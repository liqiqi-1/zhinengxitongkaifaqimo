package cn.chenyuanhang.labflow.controller;

import cn.chenyuanhang.labflow.common.ApiResponse;
import cn.chenyuanhang.labflow.entity.SlotSuggestion;
import cn.chenyuanhang.labflow.service.ScheduleService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/suggestions")
public class SuggestionController {
    private final ScheduleService scheduleService;

    public SuggestionController(ScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @GetMapping
    public ApiResponse<List<SlotSuggestion>> suggest(
            @RequestParam Long equipmentId,
            @RequestParam LocalDate date,
            @RequestParam(defaultValue = "90") int duration,
            @RequestParam(defaultValue = "中") String priority) {
        return ApiResponse.ok(scheduleService.suggest(equipmentId, date, duration, priority));
    }
}
