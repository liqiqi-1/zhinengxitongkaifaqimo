package cn.liqiqi.labflow.service;

import cn.liqiqi.labflow.entity.BookingAnalyticsTotals;
import cn.liqiqi.labflow.entity.DailyBookingMetric;
import cn.liqiqi.labflow.entity.DashboardAnalytics;
import cn.liqiqi.labflow.entity.EquipmentBookingMetric;
import cn.liqiqi.labflow.mapper.BookingMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class DashboardAnalyticsService {
    private static final Set<Integer> ALLOWED_PERIODS = Set.of(7, 14, 30);
    private final BookingMapper bookingMapper;

    public DashboardAnalyticsService(BookingMapper bookingMapper) {
        this.bookingMapper = bookingMapper;
    }

    public DashboardAnalytics summary(int periodDays) {
        if (!ALLOWED_PERIODS.contains(periodDays)) {
            throw new IllegalArgumentException("统计周期请选择近 7 天、14 天或 30 天");
        }

        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(periodDays - 1L);
        BookingAnalyticsTotals totals = bookingMapper.findAnalyticsTotals(startDate, endDate);
        Map<LocalDate, DailyBookingMetric> existingDailyMetrics = new HashMap<>();
        for (DailyBookingMetric metric : bookingMapper.findDailyAnalytics(startDate, endDate)) {
            existingDailyMetrics.put(metric.getBookingDate(), metric);
        }

        List<DailyBookingMetric> dailyBookings = new ArrayList<>(periodDays);
        for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
            dailyBookings.add(existingDailyMetrics.getOrDefault(date, emptyDay(date)));
        }

        List<EquipmentBookingMetric> equipmentRanking =
                bookingMapper.findEquipmentAnalytics(startDate, endDate);
        return new DashboardAnalytics(startDate, endDate, periodDays, totals.getTotalApplications(),
                totals.getPendingBookings(), totals.getApprovedBookings(), totals.getRejectedBookings(),
                totals.getConflictBookings(), dailyBookings, equipmentRanking);
    }

    private DailyBookingMetric emptyDay(LocalDate date) {
        DailyBookingMetric metric = new DailyBookingMetric();
        metric.setBookingDate(date);
        return metric;
    }
}
