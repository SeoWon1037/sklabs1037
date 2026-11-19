key: src-admin-adminfeedbackserviceimpl
title: AdminFeedbackServiceImpl.java
topics: spring, admin
links: code-admin
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/service/AdminFeedbackServiceImpl.java

```java
package com.sklabs1037.sklabs1037.admin.service;

import com.sklabs1037.sklabs1037.admin.dao.AdminFeedbackDao;
import com.sklabs1037.sklabs1037.admin.vo.AdminFeedbackVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 관리자 피드백 대시보드 Service 구현
 */
@Service
public class AdminFeedbackServiceImpl implements IAdminFeedbackService {

    @Autowired
    private AdminFeedbackDao adminFeedbackDao;

    @Override
    public boolean isAdmin(Long userId) {

        if (userId == null) return false;

        AdminFeedbackVO param = new AdminFeedbackVO();
        param.setUserId(userId);

        return "ADMIN".equals(adminFeedbackDao.selectUserRole(param));

    }

    @Override
    public Map<String, Object> getDashboard() {

        Map<String, Object> result = new HashMap<>();
        result.put("summary", adminFeedbackDao.selectSummary());
        result.put("tools", adminFeedbackDao.selectToolUsage());
        result.put("daily", adminFeedbackDao.selectDailyStats());

        return result;

    }

    @Override
    public List<AdminFeedbackVO> getChats(AdminFeedbackVO vo) {

        return adminFeedbackDao.selectChats(vo);

    }
}
```
