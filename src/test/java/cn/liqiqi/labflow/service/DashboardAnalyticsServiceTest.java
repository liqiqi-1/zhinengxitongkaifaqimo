package cn.liqiqi.labflow.service;

import cn.liqiqi.labflow.entity.BookingAnalyticsTotals;
import cn.liqiqi.labflow.entity.DailyBookingMetric;
import cn.liqiqi.labflow.mapper.BookingMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardAnalyticsServiceTest {
    @Mock
    private BookingMapper bookingMapper;

    @InjectMocks
    private DashboardAnalyticsService service;

    @Test
    void fillsMissingDaysAndReturnsTheSelectedDateRange() {
        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(6);
        BookingAnalyticsTotals totals = new BookingAnalyticsTotals();
        totals.setTotalApplications(8);
        totals.setPendingBookings(2);
        totals.setApprovedBookings(4);
        totals.setRejectedBookings(1);
        totals.setConflictBookings(1);

        DailyBookingMetric measuredDay = new DailyBookingMetric();
        measuredDay.setBookingDate(endDate.minusDays(2));
        measuredDay.setScheduledBookings(3);
        measuredDay.setConflicts(1);

        when(bookingMapper.findAnalyticsTotals(startDate, endDate)).thenReturn(totals);
        when(bookingMapper.findDailyAnalytics(startDate, endDate)).thenReturn(List.of(measuredDay));
        when(bookingMapper.findEquipmentAnalytics(startDate, endDate)).thenReturn(List.of());

        var summary = service.summary(7);

        assertEquals(startDate, summary.startDate());
        assertEquals(endDate, summary.endDate());
        assertEquals(7, summary.dailyBookings().size());
        assertEquals(0, summary.dailyBookings().get(0).getScheduledBookings());
        assertEquals(3, summary.dailyBookings().get(4).getScheduledBookings());
        assertEquals(1, summary.dailyBookings().get(4).getConflicts());
        assertEquals(0, summary.dailyBookings().get(summary.dailyBookings().size() - 1).getConflicts());
        assertEquals(4, summary.approvedBookings());
        assertEquals(2, summary.pendingBookings());
    }

    @Test
    void rejectsUnsupportedPeriodsBeforeQueryingTheDatabase() {
        assertThrows(IllegalArgumentException.class, () -> service.summary(10));
        verify(bookingMapper, never()).findAnalyticsTotals(
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }
}
