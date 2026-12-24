package cn.liqiqi.labflow.controller;

import cn.liqiqi.labflow.common.ApiResponse;
import cn.liqiqi.labflow.entity.DashboardAnalytics;
import cn.liqiqi.labflow.service.AuthService;
import cn.liqiqi.labflow.service.DashboardAnalyticsService;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardAnalyticsController {
    private final DashboardAnalyticsService analyticsService;
    private final AuthService authService;

    public DashboardAnalyticsController(DashboardAnalyticsService analyticsService, AuthService authService) {
        this.analyticsService = analyticsService;
        this.authService = authService;
    }

    @GetMapping("/analytics")
    public ApiResponse<DashboardAnalytics> analytics(
            @RequestParam(defaultValue = "30") int days, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        authService.requireAdministrator(userId);
        return ApiResponse.ok(analyticsService.summary(days));
    }
}
