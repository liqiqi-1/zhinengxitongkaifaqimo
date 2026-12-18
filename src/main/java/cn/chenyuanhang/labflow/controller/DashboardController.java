package cn.chenyuanhang.labflow.controller;

import cn.chenyuanhang.labflow.common.ApiResponse;
import cn.chenyuanhang.labflow.entity.DashboardSummary;
import cn.chenyuanhang.labflow.service.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping
    public ApiResponse<DashboardSummary> summary(@RequestParam(required = false) LocalDate date) {
        LocalDate queryDate = date == null ? LocalDate.now() : date;
        return ApiResponse.ok(dashboardService.summary(queryDate));
    }
}
