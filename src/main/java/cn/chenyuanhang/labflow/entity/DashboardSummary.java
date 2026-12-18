package cn.chenyuanhang.labflow.entity;

import java.util.List;

public record DashboardSummary(int equipmentCount, int todayBookingCount, int pendingCount,
                               int conflictCount, List<Booking> nextBookings,
                               List<Booking> pendingBookings) { }
