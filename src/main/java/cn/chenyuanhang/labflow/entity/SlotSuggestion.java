package cn.chenyuanhang.labflow.entity;

import java.time.LocalTime;
import java.util.List;

public record SlotSuggestion(LocalTime startTime, LocalTime endTime, int score, String label,
                             List<String> reasons, boolean available) { }
