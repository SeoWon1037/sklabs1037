package com.sklabs1037.sklabs1037.news.service;

import com.sklabs1037.sklabs1037.news.dao.NewsListDao;
import com.sklabs1037.sklabs1037.news.vo.NewsListVO;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;

// 📰 뉴스 목록: 같은 목록은 60초 동안 DB를 다시 조회하지 않는지 (DB 없이, 조회 횟수만 셈)
class NewsListServiceImplTest {

    private final AtomicInteger calls = new AtomicInteger();

    // DB 대신 "몇 번 불렸는지"만 세는 Dao를 끼운 서비스
    private NewsListServiceImpl service() throws Exception {

        NewsListDao dao = (vo) -> {
            calls.incrementAndGet();
            return new ArrayList<>(List.of(new NewsListVO()));
        };

        NewsListServiceImpl service = new NewsListServiceImpl();
        Field field = NewsListServiceImpl.class.getDeclaredField("newsListDao");
        field.setAccessible(true);
        field.set(service, dao);

        return service;

    }

    private static NewsListVO param(String category, Long stockId, int size) {

        NewsListVO vo = new NewsListVO();
        vo.setCategory(category);
        vo.setStockId(stockId);
        vo.setSize(size);

        return vo;

    }

    @Test
    void 같은_목록은_한_번만_조회한다() throws Exception {

        NewsListServiceImpl service = service();

        List<NewsListVO> first = service.getNewsList(param(null, null, 6));
        List<NewsListVO> second = service.getNewsList(param(null, null, 6));

        assertEquals(1, calls.get());
        assertEquals(first, second);

    }

    @Test
    void 분류나_개수가_다르면_따로_조회한다() throws Exception {

        NewsListServiceImpl service = service();

        service.getNewsList(param(null, null, 6));
        service.getNewsList(param("MARKET", null, 6));
        service.getNewsList(param(null, null, 15));
        service.getNewsList(param("MARKET", null, 6));

        assertEquals(3, calls.get());

    }

    @Test
    void 종목_하나의_뉴스는_담아_두지_않는다() throws Exception {

        NewsListServiceImpl service = service();

        service.getNewsList(param(null, 3L, 6));
        service.getNewsList(param(null, 3L, 6));

        assertEquals(2, calls.get());

    }
}
