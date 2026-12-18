package cn.chenyuanhang.labflow.service;

import cn.chenyuanhang.labflow.entity.DashboardSummary;
import cn.chenyuanhang.labflow.mapper.BookingMapper;
import cn.chenyuanhang.labflow.mapper.EquipmentMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;

@Service
public class DashboardService {
    private final EquipmentMapper equipmentMapper;
    private final BookingMapper bookingMapper;

    public DashboardService(EquipmentMapper equipmentMapper, BookingMapper bookingMapper) {
        this.equipmentMapper = equipmentMapper;
        this.bookingMapper = bookingMapper;
    }

    public DashboardSummary summary(LocalDate date) {
        int equipmentCount = equipmentMapper.findAll().size();
        int todayBookingCount = bookingMapper.countByDate(date);
        int pendingCount = bookingMapper.countPending();
        int conflictCount = bookingMapper.countConflicts(date);
        return new DashboardSummary(equipmentCount, todayBookingCount, pendingCount, conflictCount,
                bookingMapper.findNextByDate(date), bookingMapper.findPending());
    }
}
