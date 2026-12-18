package cn.chenyuanhang.labflow.service;

import cn.chenyuanhang.labflow.entity.Booking;
import cn.chenyuanhang.labflow.entity.Equipment;
import cn.chenyuanhang.labflow.entity.SlotSuggestion;
import cn.chenyuanhang.labflow.mapper.BookingMapper;
import cn.chenyuanhang.labflow.mapper.EquipmentMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
public class ScheduleService {
    private static final LocalTime CLOSING_TIME = LocalTime.of(20, 0);
    private static final int BUFFER_MINUTES = 15;
    private static final List<LocalTime> CANDIDATE_STARTS = List.of(
            LocalTime.of(8, 0), LocalTime.of(9, 30), LocalTime.of(11, 0),
            LocalTime.of(13, 30), LocalTime.of(15, 0), LocalTime.of(16, 30),
            LocalTime.of(18, 0));

    private final BookingMapper bookingMapper;
    private final EquipmentMapper equipmentMapper;

    public ScheduleService(BookingMapper bookingMapper, EquipmentMapper equipmentMapper) {
        this.bookingMapper = bookingMapper;
        this.equipmentMapper = equipmentMapper;
    }

    public boolean hasConflict(Long equipmentId, LocalDate date, LocalTime start, LocalTime end) {
        return bookingMapper.findForSchedule(equipmentId, date).stream()
                .anyMatch(booking -> overlaps(start, end, booking.getStartTime(), booking.getEndTime()));
    }

    public List<SlotSuggestion> suggest(Long equipmentId, LocalDate date, int duration, String priority) {
        Equipment equipment = equipmentMapper.findById(equipmentId);
        if (equipment == null) {
            throw new IllegalArgumentException("设备不存在");
        }
        if (date.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("预约日期不能早于今天");
        }
        if (duration <= 0 || duration > 360) {
            throw new IllegalArgumentException("使用时长应在 1 至 360 分钟之间");
        }
        if (!List.of("低", "中", "高").contains(priority)) {
            throw new IllegalArgumentException("无效的预约优先级");
        }

        List<Booking> existingBookings = bookingMapper.findForSchedule(equipmentId, date);
        List<SlotSuggestion> suggestions = new ArrayList<>();
        for (LocalTime startTime : CANDIDATE_STARTS) {
            if (date.equals(LocalDate.now()) && !startTime.isAfter(LocalTime.now())) {
                continue;
            }

            LocalTime endTime = startTime.plusMinutes(duration);
            if (endTime.isAfter(CLOSING_TIME)) {
                continue;
            }

            boolean conflict = existingBookings.stream().anyMatch(booking ->
                    overlaps(startTime, endTime, booking.getStartTime(), booking.getEndTime()));
            if (conflict) {
                suggestions.add(new SlotSuggestion(startTime, endTime, 0, "已有占用",
                        List.of("与现有预约时间重叠"), false));
                continue;
            }

            suggestions.add(scoreCandidate(startTime, endTime, priority, equipment, existingBookings));
        }

        suggestions.sort(Comparator.comparing(SlotSuggestion::available).reversed()
                .thenComparing(Comparator.comparingInt(SlotSuggestion::score).reversed()));
        return suggestions;
    }

    private SlotSuggestion scoreCandidate(LocalTime startTime, LocalTime endTime, String priority,
                                          Equipment equipment, List<Booking> existingBookings) {
        int score = 55;
        List<String> reasons = new ArrayList<>();
        reasons.add("时段完整可用");

        if (startTime.isAfter(LocalTime.of(8, 30)) && startTime.isBefore(LocalTime.of(16, 0))) {
            score += 12;
            reasons.add("处于设备推荐使用时段");
        }
        if ("低".equals(equipment.getDemandLevel())) {
            score += 8;
            reasons.add("当前设备排队压力较低");
        } else if ("高".equals(equipment.getDemandLevel()) && startTime.isBefore(LocalTime.of(13, 0))) {
            score += 8;
            reasons.add("高需求设备优先安排在上午");
        }
        if ("高".equals(priority) && startTime.isBefore(LocalTime.of(14, 0))) {
            score += 10;
            reasons.add("高优先级申请优先靠前安排");
        }
        if (hasBookingBuffer(startTime, endTime, existingBookings)) {
            score += 5;
            reasons.add("与相邻预约留出缓冲");
        }

        int boundedScore = Math.min(score, 99);
        String label = boundedScore >= 80 ? "优先推荐" : "可选";
        return new SlotSuggestion(startTime, endTime, boundedScore, label, reasons, true);
    }

    private boolean hasBookingBuffer(LocalTime startTime, LocalTime endTime, List<Booking> bookings) {
        return bookings.stream().noneMatch(booking ->
                startTime.isBefore(booking.getEndTime().plusMinutes(BUFFER_MINUTES))
                        && endTime.plusMinutes(BUFFER_MINUTES).isAfter(booking.getStartTime()));
    }

    private boolean overlaps(LocalTime start, LocalTime end, LocalTime otherStart, LocalTime otherEnd) {
        return start.isBefore(otherEnd) && end.isAfter(otherStart);
    }
}
