key: src-beauty-beautylabservice-1
title: BeautyLabService.java (1/2)
topics: spring, beauty
links: code-beauty
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/beauty/service/BeautyLabService.java · 1/2

```java
package com.sklabs1037.sklabs1037.beauty.service;

import com.sklabs1037.sklabs1037.beauty.dao.BeautyLabDao;
import com.sklabs1037.sklabs1037.beauty.vo.BeautyLogVO;
import com.sklabs1037.sklabs1037.beauty.vo.IngredientVO;
import com.sklabs1037.sklabs1037.client.ClaudeApiClient;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.util.*;
import java.util.regex.Pattern;

/**
 * 뷰티 랩 Service
 *
 * 1. 성분 분석 (analyze)
 *    - 사진: Claude Vision이 전성분을 "표기 순서 그대로 읽기만" (정해진 도구 형식으로 받음 → JSON 모양이 항상 같음)
 *    - 글: 붙여 넣은 전성분을 서버가 쉼표·줄바꿈으로 나눔 (AI 호출 없음, 비용 0)
 *    - 판단(역할·기능성·알레르기·피부 타입 주의)은 직접 정리한 성분 사전(T_INGREDIENT)으로
 *      → AI가 성분 효능을 지어내지 않게. 사전에 없는 성분만 AI가 읽으면서 적은 역할을 "AI 추정"으로 표시
 *
 * 2. 기획 브리프 (brief)
 *    - 브랜드 담당자가 자유롭게 쓴 요청 → Claude가 정해진 브리프 양식으로 정리 + 빠진 정보 질문
 *    - 서버가 덧붙임: 규제 확인 포인트(기능성 심사·보고, 착향제 표시, 영유아 제품 등), 성분 사전 기반 추천 성분
 *
 * - 로그인 회원만, 종류별 하루 20번 (Claude 비용)
 * - 결과는 T_BEAUTY_LOG에 JSON으로 저장 → "최근 기록"에서 다시 보기
 */
@Slf4j
@Service
public class BeautyLabService {

    public static final int DAILY_LIMIT = 20;

    // 한 번에 다룰 최대 성분 수 / 성분명 최대 길이
    private static final int MAX_ITEMS = 120;
    private static final int MAX_NAME = 80;

    public static final Set<String> SKIN_TYPES = Set.of("민감성", "건성", "지성", "여드름", "복합성", "중성");

    // 사진에서 성분 읽기
    private static final String VISION_PROMPT = """
            너는 화장품 포장 사진에서 "전성분" 목록을 옮겨 적는 도우미야.
            규칙:
            - 사진에 보이는 전성분을 표기된 순서 그대로, 한글 성분명은 한글 그대로 적어. 영문만 있으면 영문 그대로.
            - 보이지 않거나 잘리거나 흐린 부분은 절대 짐작해서 채우지 말고 note에 적어.
            - 함량 표시(예: 5%, 10,000ppm)는 성분명에서 빼고 적어.
            - role에는 그 성분의 일반적인 역할을 한국어 10자 이내로 (예: 보습, 방부제, 유화제). 확실하지 않으면 빈 문자열.
            - 전성분이 사진에 없으면 readable=false, ingredients는 빈 배열.
            - 반드시 record_label 도구로만 답해.
            """;

    private static final Map<String, Object> RECORD_LABEL_TOOL = Map.of(
            "name", "record_label",
            "description", "화장품 사진에서 읽은 제품 정보와 전성분 목록을 기록한다.",
            "input_schema", Map.of(
                    "type", "object",
                    "properties", Map.of(
                            "readable", Map.of("type", "boolean", "description", "전성분 목록을 읽을 수 있었는지"),
                            "productName", Map.of("type", "string", "description", "제품명 (보이면, 없으면 빈 문자열)"),
                            "productType", Map.of("type", "string", "description", "제품 종류 (예: 토너, 크림, 선크림, 클렌저). 모르면 빈 문자열"),
                            "ingredients", Map.of("type", "array", "items", Map.of(
                                    "type", "object",
                                    "properties", Map.of(
                                            "name", Map.of("type", "string"),
                                            "role", Map.of("type", "string")),
                                    "required", List.of("name"))),
                            "note", Map.of("type", "string", "description", "잘리거나 흐려서 못 읽은 부분 등")),
                    "required", List.of("readable", "ingredients")));

    // 기획 요청 → 브리프
    private static final String BRIEF_PROMPT = """
            너는 화장품 ODM 회사의 제품 기획 담당자야. 브랜드 담당자가 자유롭게 쓴 요청을, 연구소가 바로 검토할 수 있는 개발 브리프로 정리해.
            규칙:
            - 요청에 있는 내용만 정리하고, 없는 수치(단가, 용량, 일정 등)는 지어내지 말고 빈 문자열로 둬.
            - 애매하거나 빠진 정보는 missingQuestions에 브랜드에 되물을 질문으로 3~6개 적어. (예: 목표 단가, 용량, 출시 일정, 판매 채널, 원하는 인증)
            - keyBenefits는 정해진 값 중에서 골라.
            - mustHave는 요청에 언급된 꼭 넣고 싶은 성분, avoid는 빼달라는 성분이나 개념(예: 향료, 파라벤, 알코올, 실리콘).
            - summary는 연구소에 전달할 한두 문장 요약.
            - 반드시 write_brief 도구로만 답해.
            """;

    private static final List<String> BENEFITS = List.of(
            "보습", "진정", "미백", "주름", "탄력", "자외선차단", "각질", "트러블", "피지조절", "장벽", "쿨링", "세정");

    private static final Map<String, Object> WRITE_BRIEF_TOOL = Map.of(
            "name", "write_brief",
            "description", "제품 개발 브리프를 작성한다.",
            "input_schema", Map.of(
                    "type", "object",
                    "properties", briefProperties(),
                    "required", List.of("productName", "category", "texture", "keyBenefits", "missingQuestions", "summary")));

    // 브리프에서 "빼주세요"를 사전 성분으로 바꾸는 규칙
    private static final Map<String, List<String>> AVOID_KEYWORDS = Map.of(
            "향료", List.of("향료"),
            "파라벤", List.of("메틸파라벤", "프로필파라벤", "부틸파라벤"),
            "알코올", List.of("에탄올"),
            "실리콘", List.of("다이메티콘", "사이클로펜타실록세인"),
            "설페이트", List.of("소듐라우릴설페이트", "소듐라우레스설페이트", "암모늄라우릴설페이트"),
            "미네랄오일", List.of("미네랄오일", "페트롤라툼"),
            "페녹시에탄올", List.of("페녹시에탄올"));

    // 효능 → 추천할 사전 성분 (역할·기능성 기준)
    private static final Map<String, List<String>> BENEFIT_PICKS = Map.ofEntries(
            Map.entry("보습", List.of("글리세린", "소듐하이알루로네이트", "판테놀", "베타인", "트레할로스")),
            Map.entry("장벽", List.of("세라마이드엔피", "콜레스테롤", "스쿠알란", "판테놀")),
            Map.entry("진정", List.of("병풀추출물", "마데카소사이드", "알란토인", "판테놀", "약모밀추출물")),
            Map.entry("미백", List.of("나이아신아마이드", "알부틴", "에틸아스코빌에터", "아스코빌글루코사이드")),
            Map.entry("주름", List.of("아데노신", "레티놀", "레티닐팔미테이트")),
            Map.entry("탄력", List.of("팔미토일펜타펩타이드-4", "아세틸헥사펩타이드-8", "아데노신")),
            Map.entry("자외선차단", List.of("징크옥사이드", "티타늄디옥사이드", "비스-에틸헥실옥시페놀메톡시페닐트라이아진", "에틸헥실트라이아존")),
            Map.entry("각질", List.of("글루코노락톤", "만델릭애시드", "락틱애시드")),
            Map.entry("트러블", List.of("살리실릭애시드", "약모밀추출물", "티트리잎오일", "병풀추출물")),
            Map.entry("피지조절", List.of("나이아신아마이드", "살리실릭애시드", "녹차추출물")),
            Map.entry("쿨링", List.of("엘-멘톨", "알로에베라잎추출물")),
            Map.entry("세정", List.of("코카미도프로필베타인", "데실글루코사이드", "소듐코코일글루타메이트")));

    private static final Pattern SPLIT = Pattern.compile("(?<!\\d),|,(?!\\d)|\\n|;|·|ㆍ");

    @Autowired
    private ClaudeApiClient claudeApiClient;

    @Autowired
    private IngredientDictionary dictionary;

    @Autowired
    private BeautyLabDao beautyLabDao;

    @Autowired
    private JsonMapper jsonMapper;

    // ============================================
    // 1. 성분 분석
    // ============================================
    public Map<String, Object> analyze(Long userId, String imageBase64, String mediaType, String text, String skinType) {

        checkLimit(userId, "ANALYZE");

        Read read = readItems(imageBase64, mediaType, text, null);

        Map<String, Object> result = buildAnalysis(read.items(), skinType);
        result.put("inputType", read.image() ? "IMAGE" : "TEXT");
        result.put("productName", read.productName());
        result.put("productType", read.productType());
        result.put("readNote", read.note());
        result.put("skinType", skinType);

        result.put("logId", saveLog(userId, "ANALYZE", read.image() ? "IMAGE" : "TEXT", read.title(), read.items().size(), result));
        result.put("remaining", Math.max(0, DAILY_LIMIT - countToday(userId, "ANALYZE")));

        return result;

    }

    // 사진 또는 글에서 읽은 전성분
    record Read(List<String[]> items, String productName, String productType, String note, boolean image) {

        // 기록 제목: 제품명 → 없으면 "정제수 외 24개"
        String title() {
            return !productName.isEmpty() ? productName : items.get(0)[0] + " 외 " + (items.size() - 1) + "개";
        }
    }

    // 전성분 읽기 (사진: Claude Vision이 읽기만 / 글: 서버가 나눔, AI 호출 없음)
    // - label: 비교에서 "A 제품" 같은 이름 (오류 메시지에 붙임), name: 직접 적은 제품명
    @SuppressWarnings("unchecked")
    private Read readItems(String imageBase64, String mediaType, String text, String label) {

        boolean isImage = imageBase64 != null && !imageBase64.isBlank();
        String who = label == null ? "" : label + ": ";
        String productName = "";
        String productType = "";
        String note = "";
        List<String[]> items = new ArrayList<>();   // [이름, AI 역할]

        if (isImage) {

            if (!claudeApiClient.isConfigured()) throw new IllegalStateException("AI 기능이 설정되지 않았습니다.");

            Map<String, Object> image = Map.of("type", "image", "source",
                    Map.of("type", "base64", "media_type", mediaType, "data", imageBase64));
            Map<String, Object> ask = Map.of("type", "text", "text", "이 화장품 사진의 전성분을 읽어서 record_label로 기록해줘.");

            Map<String, Object> response = claudeApiClient.createMessage(VISION_PROMPT, List.of(RECORD_LABEL_TOOL),
                    List.of(Map.of("role", "user", "content", List.of(image, ask))),
                    Map.of("type", "tool", "name", "record_label"), 4096);

            Map<String, Object> input = toolInput(response, "record_label");

            if (!Boolean.TRUE.equals(input.get("readable"))) {
                throw new IllegalArgumentException(who + "사진에서 전성분을 찾지 못했어요. 성분표가 크고 선명하게 보이게 다시 찍어주세요."
                        + (str(input.get("note")).isEmpty() ? "" : " (" + str(input.get("note")) + ")"));
            }

            productName = cut(str(input.get("productName")), 100);
            productType = cut(str(input.get("productType")), 30);
            note = cut(str(input.get("note")), 300);

            Object list = input.get("ingredients");
            if (list instanceof List<?> l) {
                for (Object o : l) {
                    if (o instanceof Map<?, ?> m) {
                        String name = cut(str(m.get("name")).trim(), MAX_NAME);
                        if (!name.isEmpty()) items.add(new String[]{name, cut(str(m.get("role")).trim(), 20)});
                    }
                }
            }

        } else {

            for (String name : splitIngredients(text)) items.add(new String[]{name, ""});

        }

        if (items.isEmpty()) throw new IllegalArgumentException(who + "성분을 하나도 찾지 못했어요.");
        if (items.size() > MAX_ITEMS) items = new ArrayList<>(items.subList(0, MAX_ITEMS));

        return new Read(items, productName, productType, note, isImage);

    }

    // ============================================
    // 1-2. 두 제품 성분 비교
    // ============================================
    @SuppressWarnings("unchecked")
    public Map<String, Object> compare(Long userId, Map<String, String> a, Map<String, String> b, String skinType) {

        checkLimit(userId, "COMPARE");

        Read ra = readItems(a.get("image"), a.get("mediaType"), a.get("text"), "A 제품");
        Read rb = readItems(b.get("image"), b.get("mediaType"), b.get("text"), "B 제품");

        Map<String, Object> resA = buildAnalysis(ra.items(), skinType);
        Map<String, Object> resB = buildAnalysis(rb.items(), skinType);

        String nameA = firstNonBlank(a.get("name"), ra.productName(), "A 제품");
        String nameB = firstNonBlank(b.get("name"), rb.productName(), "B 제품");
        resA.put("productName", nameA);
        resB.put("productName", nameB);

        // 성분 이름을 사전 기준으로 맞춰서 비교 (사전에 없으면 표기 차이만 맞춘 이름)
        Map<String, String> keysA = compareKeys(ra.items());
        Map<String, String> keysB = compareKeys(rb.items());

        List<String> common = new ArrayList<>();
        List<String> onlyA = new ArrayList<>();
        List<String> onlyB = new ArrayList<>();

        keysA.forEach((k, label) -> (keysB.containsKey(k) ? common : onlyA).add(label));
        keysB.forEach((k, label) -> { if (!keysA.containsKey(k)) onlyB.add(label); });

        int union = keysA.size() + keysB.size() - common.size();
        int similarity = union == 0 ? 0 : Math.round(common.size() * 100f / union);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("a", resA);
        result.put("b", resB);
        result.put("common", common);
        result.put("onlyA", onlyA);
        result.put("onlyB", onlyB);
        result.put("similarity", similarity);
        result.put("skinType", skinType);
        result.put("verdicts", verdicts(nameA, nameB, resA, resB, similarity, skinType));

        boolean image = ra.image() || rb.image();
        result.put("logId", saveLog(userId, "COMPARE", image ? "IMAGE" : "TEXT", cut(nameA + " vs " + nameB, 200),
                ra.items().size() + rb.items().size(), result));
        result.put("remaining", Math.max(0, DAILY_LIMIT - countToday(userId, "COMPARE")));

        return result;

    }

    // 비교용 이름 (사전 한글명 → 없으면 정규화한 이름) → 화면에 보일 이름
    private Map<String, String> compareKeys(List<String[]> items) {

        Map<String, String> keys = new LinkedHashMap<>();

        for (String[] item : items) {
            IngredientVO hit = dictionary.find(item[0]);
            String label = hit != null ? hit.getNameKo() : item[0];
            keys.putIfAbsent(hit != null ? "#" + hit.getIngredientId() : IngredientDictionary.normalize(item[0]), label);
        }

        return keys;

    }

    // 비교 요약 문장 (규칙으로)
    @SuppressWarnings("unchecked")
    private List<String> verdicts(String nameA, String nameB, Map<String, Object> a, Map<String, Object> b, int similarity, String skinType) {

        List<String> out = new ArrayList<>();

        out.add("두 제품의 성분이 " + similarity + "% 겹쳐요." + (similarity >= 60 ? " 꽤 비슷한 처방이에요." : similarity <= 25 ? " 처방이 많이 달라요." : ""));

        Set<String> fa = ((Map<String, List<String>>) a.get("functional")).keySet();
        Set<String> fb = ((Map<String, List<String>>) b.get("functional")).keySet();
        for (String t : fa) if (!fb.contains(t)) out.add(nameA + "에만 " + t + " 기능성 고시 성분이 들어 있어요.");
        for (String t : fb) if (!fa.contains(t)) out.add(nameB + "에만 " + t + " 기능성 고시 성분이 들어 있어요.");

        int alA = ((List<?>) a.get("allergens")).size();
        int alB = ((List<?>) b.get("allergens")).size();
        boolean frA = Boolean.TRUE.equals(a.get("fragrance"));
        boolean frB = Boolean.TRUE.equals(b.get("fragrance"));

        if (frA != frB) out.add((frA ? nameB : nameA) + "은(는) 향료가 표시돼 있지 않아요.");
        if (alA != alB) out.add("알레르기 유발 가능 착향제: " + nameA + " " + alA + "개 / " + nameB + " " + alB + "개");

        if (skinType != null) {
            int ca = ((List<?>) a.get("skinCautions")).size();
            int cb = ((List<?>) b.get("skinCautions")).size();
            out.add(ca == cb
                    ? skinType + " 피부 기준 주의 성분 수는 같아요 (" + ca + "개)."
                    : skinType + " 피부 기준으로는 " + (ca < cb ? nameA : nameB) + "의 주의 성분이 더 적어요 (" + Math.min(ca, cb) + "개 vs " + Math.max(ca, cb) + "개).");
        }

        return out;

    }

    private String firstNonBlank(String... values) {

        for (String v : values) if (v != null && !v.isBlank()) return cut(v.trim(), 60);

        return "";

    }

    // 사전으로 판단
    private Map<String, Object> buildAnalysis(List<String[]> items, String skinType) {

        List<Map<String, Object>> rows = new ArrayList<>();
        Map<String, List<String>> functional = new LinkedHashMap<>();
        List<String> allergens = new ArrayList<>();
        List<Map<String, Object>> skinCautions = new ArrayList<>();
        List<String> preservatives = new ArrayList<>();
        Map<String, Integer> categories = new LinkedHashMap<>();
        boolean fragrance = false;
        int matched = 0;
        Set<Long> seen = new HashSet<>();

        for (int i = 0; i < items.size(); i++) {

            String name = items.get(i)[0];
            IngredientVO hit = dictionary.find(name);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("order", i + 1);
            row.put("name", name);
            row.put("matched", hit != null);

            if (hit != null) {

                matched++;
                row.put("nameKo", hit.getNameKo());
                row.put("nameEn", hit.getNameEn());
                row.put("category", hit.getCategory());
                row.put("description", hit.getDescription());
                row.put("functional", hit.getFunctional());
                row.put("allergen", "Y".equals(hit.getAllergenYn()));
                row.put("caution", hit.getCaution());

                boolean first = seen.add(hit.getIngredientId());

                if (first) {

                    categories.merge(hit.getCategory(), 1, Integer::sum);
                    if (hit.getFunctional() != null) functional.computeIfAbsent(hit.getFunctional(), k -> new ArrayList<>()).add(hit.getNameKo());
                    if ("Y".equals(hit.getAllergenYn())) allergens.add(hit.getNameKo());
                    if ("향료".equals(hit.getNameKo())) fragrance = true;
                    if (hit.getCategory().contains("방부")) preservatives.add(hit.getNameKo());

                    boolean forSkin = skinType != null && hit.getCautionSkin() != null
                            && Arrays.asList(hit.getCautionSkin().split(",")).contains(skinType);
                    row.put("skinCaution", forSkin);

                    if (forSkin) {
                        Map<String, Object> c = new LinkedHashMap<>();
                        c.put("name", hit.getNameKo());
                        c.put("caution", hit.getCaution());
```
