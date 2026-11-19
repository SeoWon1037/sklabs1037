key: src-ai-aichatserviceimpl-1
title: AiChatServiceImpl.java (1/3)
topics: spring, ai
links: code-ai
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ai/service/AiChatServiceImpl.java · 1/3

```java
package com.sklabs1037.sklabs1037.ai.service;

import com.sklabs1037.sklabs1037.client.ClaudeApiClient;
import com.sklabs1037.sklabs1037.client.TossApiClient;
import com.sklabs1037.sklabs1037.ai.dao.AiChatDao;
import com.sklabs1037.sklabs1037.ai.vo.AiChatVO;
import com.sklabs1037.sklabs1037.ai.vo.AiScreenVO;
import com.sklabs1037.sklabs1037.ai.vo.AiStockVO;
import com.sklabs1037.sklabs1037.mock.service.IMockTradeService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.util.*;

/**
 * AI 챗봇 Service 구현 (AI Agent)
 *
 * Agent 동작 방식
 *   1. Claude에게 질문 + 쓸 수 있는 도구 목록을 보냄
 *   2. Claude가 "이 도구 써줘(tool_use)"라고 하면 → 우리가 실행해서 결과를 돌려줌
 *   3. Claude가 최종 답변(end_turn)을 줄 때까지 반복 (최대 MAX_TURNS번)
 *   → 어떤 도구를 언제 쓸지는 Claude가 스스로 판단
 *
 * 피드백
 *   - 모든 질문/답변/사용 도구를 T_AI_CHAT_LOG에 기록
 *   - 사용자가 👍/👎를 누르면 RATING 저장 → 👎 답변을 모아 프롬프트/도구 개선에 활용
 *
 * 개선 이력
 *   - 수익률 비교 질문에서 종목별 시세를 전부 받아 AI가 직접 계산하던 문제
 *     → get_return_ranking 도구 추가 (계산은 SQL, AI는 설명만) : 도구 호출 6회 → 1회
 *   - "왜 올랐/내렸어?" 같은 질문에 숫자만 답하던 문제
 *     → search_news 도구 추가 (30분마다 수집하는 T_NEWS를 RAG 검색 대상으로)
 *   - 모의투자 기능 추가 후 "내 포트폴리오 어때?"에 답하지 못하던 문제
 *     → get_my_mock_portfolio 도구 추가 (질문한 회원 본인의 계좌만 조회, 회원 번호는 AI가 아니라 서버 세션에서)
 *   - 종목이 3,900개로 늘어 "코스닥에서 5일 연속 오른 종목" 같은 조건 질문이 생김
 *     → screen_stocks 도구 추가 (AI는 정해진 조건 칸만 채우고, SQL은 서버에 고정 → 아무 SQL이나 실행될 위험 없음)
 *   - "주식 비서"에서 "AI 챗봇"으로: 주식 밖의 질문도 답함 · 로그인 없이도 질문 가능
 *     → 시스템 프롬프트 = AiChatRules.FRAME(고정 틀) + 아래 주식 규칙. 로그인이 필요한 도구는 loginRequired로 안내
 *     → send_couple_heart 도구 추가 ("커플한테 하트 보내줘"). 누구에게 보낼지는 AI가 아니라 서버가 세션의 회원으로 정함
 */
@Slf4j
@Service
public class AiChatServiceImpl implements IAiChatService {

    // 도구 반복 최대 횟수 (무한 반복 + 비용 폭주 방지)
    private static final int MAX_TURNS = 5;

    // 주식 질문일 때의 규칙 (기본 = 버전 0). 실제 프롬프트는 AiChatRules.systemPrompt()가 고정 틀을 앞에 붙여 만듦
    // - 실제로 쓰는 프롬프트는 PromptStore가 정함: 관리자가 적용한 개선 버전이 있으면 그것, 없으면 이것
    static final String BASE_PROMPT = """
            주식 질문에서 너는 한국 주식 분석 도우미야.
            규칙:
            - 주가, 날짜, 거래량 같은 숫자는 반드시 도구로 조회한 값만 사용해. 절대 지어내지 마.
            - 종목코드를 모르면 먼저 find_stock으로 찾아.
            - 여러 종목의 수익률 비교나 순위 질문은 get_return_ranking 한 번으로 답해. 수익률을 직접 계산하지 마.
            - "~한 종목 찾아줘"처럼 조건으로 종목을 고르는 질문(연속 상승·하락, 기간 수익률, 시가총액, 거래량 급증, 최고가 근처, 가격대)은 screen_stocks로 답해.
              조건을 도구 입력으로 옮기고, 결과는 "- 종목명(코드): 핵심 숫자" 한 줄씩. 조건에 맞는 전체 개수(matchCount)와 기준일도 알려줘.
              시가총액은 억 원 단위로 넣어 (1조 = 10000). 결과가 없으면 조건을 조금 넓혀 다시 찾아볼지 제안해.
            - 회사가 무슨 사업을 하는지 같은 질문은 search_stock_docs로 문서를 찾아 그 내용을 근거로 답해.
            - 최근 이슈, 주가가 오르거나 내린 이유, 뉴스 질문은 search_news로 최근 기사를 찾아 근거로 답해.
            - "내 포트폴리오", "내 모의투자", "내 계좌", "내 보유 종목" 질문은 get_my_mock_portfolio로 조회해서 답해.
              종목 비중이 한쪽에 몰렸는지, 수익/손실 종목, 현금 비중을 짚어주고 필요하면 다른 도구로 해당 종목 흐름·뉴스를 확인해.
              모의투자는 가상 자금 3,000만 원으로 하는 연습 계좌라는 점을 기억해.
            - 근거는 가장 중요한 3~4개만 골라 짧게 요약해. 비슷한 기사는 하나로 묶어.
            - 지원 종목은 코스피·코스닥 상장 주식과 ETF야. find_stock으로 찾아도 없으면 지원하지 않는다고 말해.
            - 시세 데이터의 기준 날짜를 함께 알려줘.
            - 투자 권유(사라/팔라)는 하지 말고, 데이터 기반 설명만 해. 답변 끝에 "투자 판단은 본인 책임입니다."를 붙여.
            """;

    // screen_stocks 정렬 (정해진 값만 SQL로, TOOLS보다 먼저 만들어져야 함)
    private static final Set<String> SCREEN_SORTS = Set.of(
            "return_desc", "return_asc", "change_desc", "change_asc", "market_cap_desc",
            "volume_ratio_desc", "up_streak_desc", "down_streak_desc");

    // Claude에게 알려줄 도구 목록 (이름, 설명, 입력 형식)
    private static final List<Map<String, Object>> TOOLS = List.of(
            tool("find_stock",
                    "종목명 또는 6자리 종목코드로 코스피·코스닥 종목(ETF 포함 약 3,000개)을 찾는다. 최대 20개. query를 빈 문자열로 주면 주요 종목 목록을 준다.",
                    Map.of("query", Map.of("type", "string", "description", "종목명(예: 삼성전자) 또는 종목코드(예: 005930)")),
                    List.of("query")),
            tool("get_current_price",
                    "토스증권 API로 종목의 최신 현재가를 조회한다.",
                    Map.of("symbol", Map.of("type", "string", "description", "6자리 종목코드")),
                    List.of("symbol")),
            tool("get_price_history",
                    "DB에 쌓인 일봉(시가/고가/저가/종가/거래량)을 최신 날짜부터 조회한다. 한 종목의 추세 분석에 사용.",
                    Map.of("symbol", Map.of("type", "string", "description", "6자리 종목코드"),
                            "days", Map.of("type", "integer", "description", "조회할 거래일 수 (1~100)")),
                    List.of("symbol", "days")),
            tool("get_return_ranking",
                    "코스피·코스닥 주식(ETF 제외)의 최근 N거래일 수익률(%) 상위 15개와 하위 15개를 높은 순으로 준다. 시작일/종료일 종가 포함. 순위 질문에 사용.",
                    Map.of("days", Map.of("type", "integer", "description", "수익률 기간 (거래일 수, 1~99)")),
                    List.of("days")),
            tool("screen_stocks",
                    "코스피·코스닥 종목(약 3,900개)을 조건으로 골라준다(스크리너). 조건은 모두 선택이고 함께 쓰면 AND. 최근 거래일 종가 기준. 최대 30개 + 조건에 맞는 전체 개수(matchCount).",
                    screenProperties(),
                    List.of()),
            tool("search_stock_docs",
                    "종목 설명 문서를 키워드로 검색한다. 회사의 사업 내용, 특징을 답할 때 근거로 사용.",
                    Map.of("query", Map.of("type", "string", "description", "핵심 단어만 공백으로 구분 (조사 빼고). 예: 'SK하이닉스 HBM'")),
                    List.of("query")),
            tool("search_news",
                    "30분마다 수집되는 최근 뉴스(제목, 언론사, 발행 시각)를 키워드로 검색해 최신순으로 최대 10건 준다. 최근 이슈, 주가 변동 이유를 답할 때 근거로 사용.",
                    Map.of("query", Map.of("type", "string", "description", "핵심 단어만 공백으로 구분. 예: '삼성전자', '코스피 외국인'"),
                            "days", Map.of("type", "integer", "description", "최근 며칠 기사인지 (1~7, 기본 3)")),
                    List.of("query")),
            tool("get_my_mock_portfolio",
                    "질문한 사용자 본인의 모의투자 계좌를 조회한다. 현금, 총자산, 시작 자금 대비 수익률, 보유 종목별 수량·평균 단가·현재가·평가손익·비중(%), 체결 대기 중인 지정가 주문, 최근 거래 5건을 준다.",
                    Map.of(),
                    List.of()),
            tool("send_couple_heart",
                    "질문한 사용자의 커플(애인)에게 💗 하트를 한 개 보낸다. 사용자가 하트를 보내 달라고 직접 말했을 때만 쓴다. 받는 사람은 서버가 정하므로 입력이 없다. 결과: sent.today = 오늘 보낸 개수, sent.total = 지금까지 보낸 개수.",
                    Map.of(),
                    List.of()),
            tool("send_couple_message",
                    "질문한 사용자의 커플(애인)에게 짧은 한마디를 보낸다. 상대에게 알림과 푸시로 그 내용이 간다. 사용자가 전해 달라고 한 말만 보낸다.",
                    Map.of("text", Map.of("type", "string", "description", "전할 말 (100자까지, 사용자가 말한 그대로)")),
                    List.of("text")),
            tool("get_couple_info",
                    "질문한 사용자의 커플 정보를 조회한다. 상대 이름, 함께한 날 수, 다음 기념일(100일 단위 · 주년), 두 사람의 생일(월 · 일, 다가오는 날짜, 남은 날 dDay)을 준다.",
                    Map.of(),
                    List.of()),
            tool("get_weather",
                    "오늘 날씨를 조회한다 (서울 · 경기권만). 하늘 상태, 최저 · 최고 · 현재 기온, 비 올 확률(%), 미세먼지를 준다.",
                    Map.of("region", Map.of("type", "string", "description", "지역 이름 (서울, 인천, 수원, 성남, 고양, 용인, 부천, 안양, 화성, 의정부 중 하나). 말하지 않았으면 서울")),
                    List.of()),
            tool("add_plan",
                    "질문한 사용자의 약속(일정)을 저장한다. 하루 전과 당일 오전 9시에 알림이 간다. 사용자가 약속을 잡아 달라고 했을 때만 쓴다.",
                    Map.of("title", Map.of("type", "string", "description", "약속 이름 (예: 민지랑 저녁)"),
                            "date", Map.of("type", "string", "description", "날짜 YYYY-MM-DD (한국 시간)"),
                            "time", Map.of("type", "string", "description", "시간 HH:mm 24시간 (예: 19:00). 시간을 모르면 넣지 않는다"),
                            "place", Map.of("type", "string", "description", "장소 (예: 강남). 없으면 넣지 않는다"),
                            "shared", Map.of("type", "boolean", "description", "커플(애인)과 함께하는 약속이면 true → 상대에게도 보이고 알림이 감"),
                            "weekly", Map.of("type", "boolean", "description", "매주 반복이면 true → 그 날짜부터 12주치")),
                    List.of("title", "date")),
            tool("list_plans",
                    "질문한 사용자의 앞으로의 약속을 시간순으로 준다 (id, title, place, date, time, weekday).",
                    Map.of(),
                    List.of()),
            tool("delete_plan",
                    "질문한 사용자의 약속 하나를 지운다. id는 list_plans로 확인한 값만 쓴다.",
                    Map.of("id", Map.of("type", "integer", "description", "지울 약속의 id"),
                            "all", Map.of("type", "boolean", "description", "반복 약속을 그 약속부터 뒤의 것까지 모두 지우려면 true")),
                    List.of("id")),
            tool("open_website",
                    "바깥 사이트를 새 창으로 연다 (정해진 사이트만). query를 주면 그 사이트에서 검색한 화면을 연다. 사용자가 열어 달라 · 찾아 달라고 했을 때만 쓴다.",
                    Map.of("site", Map.of("type", "string", "enum", new ArrayList<>(AiChatRules.SITES.keySet()),
                                    "description", "youtube=유튜브, youtube_music=유튜브 뮤직, naver=네이버, google=구글, daum=다음, naver_map=네이버 지도, kakao_map=카카오맵, gmail=지메일, netflix=넷플릭스, chzzk=치지직, twitch=트위치, instagram=인스타그램, github=깃허브, coupang=쿠팡"),
                            "query", Map.of("type", "string", "description", "그 사이트에서 검색할 말 (없으면 넣지 않는다)")),
                    List.of("site")),
            tool("open_page",
                    "SKLabs의 화면을 연다. 사용자가 어떤 화면을 열어 달라 · 가 달라 · 보여 달라고 했을 때만 쓴다. 성공하면 사용자의 화면이 그 화면으로 바뀐다.",
                    Map.of("page", Map.of("type", "string", "enum", new ArrayList<>(AiChatRules.PAGES.keySet()),
                            "description", "home=첫 화면, stock=주식 종목, mock=모의투자, market=중고거래, market_sell=판매하기, market_my=내 장터, messages=메시지, couple=커플, plans=내 약속·음성 브리핑, brain=세컨드 브레인(내 메모), pc=PC 프로그램 실행(PC 도우미 연결), translate=번역, calendar=증시 일정, whatif=그때 샀더라면, league=AI 리그, predict=예측 게임, quiz=뉴스 퀴즈, persona=투자 성향 테스트, tree=글자 트리, duel=친구 대결, activity=내 활동, mypage=마이페이지, login=로그인, support=문의하기, about=만든 사람")),
                    List.of("page")),
            tool("save_memo",
                    "사용자의 세컨드 브레인(메모장)에 메모를 하나 남긴다. 사용자가 메모 · 기록해 달라고 했을 때만 쓴다.",
                    Map.of("text", Map.of("type", "string", "description", "남길 말 (사용자가 말한 그대로)"),
                            "topics", Map.of("type", "array", "items", Map.of("type", "string"), "description", "주제 태그 0~3개 (예: spring)")),
                    List.of("text")),
            tool("search_memos",
                    "사용자의 세컨드 브레인에서 찾을 말이 제목 · 본문 · 주제에 들어간 노트를 8개까지 찾는다 (id, kind, title, topics, snippet).",
                    Map.of("query", Map.of("type", "string", "description", "찾을 말 (예: JPA)")),
                    List.of("query")),
            tool("organize_memos",
                    "사용자의 메모 중 주제(query)가 들어간 것을 모아 AI가 정리 문서를 만들고 저장한다. 성공하면 사용자 화면에 그 문서가 열린다. 하루 20번까지.",
                    Map.of("query", Map.of("type", "string", "description", "정리할 주제 낱말 (예: Spring)")),
                    List.of("query")),
            tool("search_market",
                    "SKLabs 중고거래 장터에서 지금 판매 중인 상품을 찾는다. 제목 · 가격(원) · 지역 · 판매자를 최대 8개 준다.",
                    Map.of("query", Map.of("type", "string", "description", "찾을 낱말 (예: 아이폰 15)"),
                            "max_price", Map.of("type", "integer", "description", "이 가격(원) 이하만. 없으면 넣지 않는다")),
                    List.of("query"))
    );

    // 🖥️ 내 PC 프로그램 실행 (PC 도우미가 연결되어 프로그램 목록이 같이 왔을 때만 도구 목록에 더함)
    private static final Map<String, Object> LAUNCH_TOOL = tool("launch_program",
            "사용자의 PC에 설치된 프로그램 · 게임을 실행한다. 시스템 프롬프트의 <programs> 목록에 있는 이름만 쓸 수 있다. 사용자가 실행해 달라고 했을 때만 쓴다.",
            Map.of("name", Map.of("type", "string", "description", "<programs> 목록에 있는 이름 그대로")),
            List.of("name"));

    // 채점용 재답변에서는 실제 행동(하트)을 하는 도구를 뺀 목록
    private static final List<Map<String, Object>> READ_ONLY_TOOLS = AiChatRules.withoutActions(TOOLS);

    @Autowired
    private ClaudeApiClient claudeApiClient;

    @Autowired
    private PromptStore promptStore;

    @Autowired
    private TossApiClient tossApiClient;

    @Autowired
    private AiChatDao aiChatDao;

    @Autowired
    private IMockTradeService mockTradeService;

    @Autowired
    private com.sklabs1037.sklabs1037.couple.service.CoupleService coupleService;

    @Autowired
    private com.sklabs1037.sklabs1037.plan.service.PlanService planService;

    @Autowired
    private com.sklabs1037.sklabs1037.market.service.MarketService marketService;

    @Autowired
    private com.sklabs1037.sklabs1037.brain.service.BrainService brainService;

    @Autowired
    private com.sklabs1037.sklabs1037.plan.service.VoiceBriefService voiceBriefService;

    // 도구 결과를 JSON 문자열로 바꿀 때 사용 (Spring Boot가 만들어둔 것 재사용)
    @Autowired
    private JsonMapper jsonMapper;

    // ============================================
    // Agent 반복
    // ============================================
    @Override
    public AiChatVO chat(AiChatVO vo) throws Exception {

        PromptStore.Active prompt = promptStore.active();
        vo.setPromptVersion(prompt.version());

        // 체험 계정(모두가 같이 쓰는 계정)은 하트 · 약속처럼 무언가를 바꾸는 도구를 쓰지 않음
        // 🖥️ PC 도우미가 연결된 화면이 "실행해줘" 같은 말과 함께 설치된 프로그램 목록을 보냈으면 launch_program 도구를 더함
        List<String> programs = AiChatRules.programs(vo.getPrograms());
        List<Map<String, Object>> tools = vo.isReadOnly() ? READ_ONLY_TOOLS : TOOLS;
        if (!programs.isEmpty()) {
            tools = new ArrayList<>(tools);
            tools.add(LAUNCH_TOOL);
        }

        AgentResult r = runAgent(prompt.content(), vo.getMessage(), vo.getUserId(), tools, AiChatRules.history(vo.getHistory()), programs, "off".equals(vo.getPcStatus()));

        vo.setSources(r.sources());
        vo.setLoginRequired(r.loginRequired());
        vo.setNavigate(r.navigate());
        vo.setLaunch(r.launch());
        vo.setOpenUrl(r.openUrl());
        return finish(vo, r.answer(), r.toolsUsed());

    }

    // 🔁 프롬프트 개선 채점용: 주어진 프롬프트로 답만 받기 (기록 저장 안 함)
    @Override
    public Map<String, Object> answerWith(String systemPrompt, String question, Long userId) {

        AgentResult r = runAgent(systemPrompt, question, userId, READ_ONLY_TOOLS, List.of(), List.of(), false);   // 채점 중에 진짜 하트가 나가면 안 됨

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("answer", r.answer());
        m.put("tools", String.join(", ", r.toolsUsed()));

        return m;

    }

    // navigate: 🧭 open_page로 열기로 한 화면 주소 (없으면 null)
    // launch: 🖥️ launch_program으로 실행하기로 한 프로그램 이름 (실제 실행은 화면이 PC 도우미에게 시킴, 없으면 null)
    // openUrl: 🌐 open_website로 열기로 한 바깥 사이트 주소 (AiChatRules.SITES 표에서 만든 것, 없으면 null)
    record AgentResult(String answer, List<String> toolsUsed, List<Map<String, Object>> sources, boolean loginRequired, String navigate, String launch, String openUrl) {
    }

    // 질문 하나를 Claude + 도구 반복으로 답하기
    @SuppressWarnings("unchecked")
    // history: 🧠 앞에 나눈 대화 (AiChatRules.history가 다듬은 것, 없으면 빈 목록)
    // programs: 🖥️ 이 PC에 설치된 프로그램 이름 (없으면 빈 목록)
    private AgentResult runAgent(String stockRules, String question, Long userId, List<Map<String, Object>> tools, List<Map<String, Object>> history, List<String> programs, boolean helperOff) {

        // 고정 틀(무엇이든 답하기 · 로그인 안내 · 하트) + 주식 규칙
        String systemPrompt = AiChatRules.systemPrompt(stockRules, userId != null, java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul")))
                + AiChatRules.programsPrompt(programs, helperOff);
        String launch = null;
        String openUrl = null;
        boolean loginRequired = false;
        String navigate = null;

        // 대화 기록 (질문 → 도구 요청 → 도구 결과 → ... 순서로 쌓임)
        List<Map<String, Object>> messages = new ArrayList<>(history);
        messages.add(Map.of("role", "user", "content", question));

        List<String> toolsUsed = new ArrayList<>();
        List<Map<String, Object>> sources = new ArrayList<>();   // 🧾 답변 근거 (화면에 링크로)

        for (int turn = 0; turn < MAX_TURNS; turn++) {

            // 1. Claude 호출
            Map<String, Object> response = claudeApiClient.createMessage(systemPrompt, tools, messages);
            List<Map<String, Object>> content = (List<Map<String, Object>>) response.get("content");

            // Claude의 응답도 대화 기록에 추가 (다음 호출 때 "내가 이 도구를 요청했었지"를 알 수 있게)
            messages.add(Map.of("role", "assistant", "content", content));

            // 2. 도구 요청이 아니면 → 최종 답변
            if (!"tool_use".equals(response.get("stop_reason"))) {

                String answer = extractText(content);

                // 답변 길이 제한에 걸려 중간에 끊긴 경우 → 끊긴 걸 그대로 보여주지 않고 안내 문구 추가
                if ("max_tokens".equals(response.get("stop_reason"))) {
                    log.warn("AI 답변 길이 초과로 잘림: {}", question);
                    answer += "\n\n(답변이 길어 일부가 생략되었습니다. 궁금한 부분을 나눠서 질문해주세요.)";
                }

                return new AgentResult(answer, toolsUsed, sources, loginRequired, navigate, launch, openUrl);

            }

            // 3. 요청받은 도구들 실행 → 결과를 대화 기록에 추가
            List<Map<String, Object>> toolResults = new ArrayList<>();

            for (Map<String, Object> block : content) {

                if (!"tool_use".equals(block.get("type"))) continue;

                String toolName = (String) block.get("name");
```
