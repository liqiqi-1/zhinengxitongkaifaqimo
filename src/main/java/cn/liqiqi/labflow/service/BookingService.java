package cn.liqiqi.labflow.service;

import cn.liqiqi.labflow.entity.Booking;
import cn.liqiqi.labflow.entity.BookingPage;
import cn.liqiqi.labflow.entity.Equipment;
import cn.liqiqi.labflow.mapper.BookingMapper;
import cn.liqiqi.labflow.mapper.EquipmentMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
public class BookingService {
    private static final LocalTime OPENING_TIME = LocalTime.of(8, 0);
    private static final LocalTime LAST_START_TIME = LocalTime.of(18, 0);
    private static final LocalTime CLOSING_TIME = LocalTime.of(20, 0);
    private static final int MAX_DURATION_MINUTES = 360;
    private static final List<String> DECISION_STATUSES = List.of("已通过", "已驳回", "冲突");

    private final BookingMapper bookingMapper;
    private final EquipmentMapper equipmentMapper;
    private final ScheduleService scheduleService;

    public BookingService(BookingMapper bookingMapper, EquipmentMapper equipmentMapper,
                          ScheduleService scheduleService) {
        this.bookingMapper = bookingMapper;
        this.equipmentMapper = equipmentMapper;
        this.scheduleService = scheduleService;
    }

    public BookingPage page(String status, LocalDate date, String keyword,
                            Long equipmentId, int page, int size) {
        String normalizedKeyword = keyword == null || keyword.isBlank() ? null : keyword.trim();
        String normalizedStatus = status == null || status.isBlank() ? null : status;
        Long normalizedEquipmentId = equipmentId == null || equipmentId <= 0 ? null : equipmentId;
        int pageSize = Math.min(Math.max(size, 1), 50);
        int pageNumber = Math.max(page, 1);
        long requestedOffset = (long) (pageNumber - 1) * pageSize;
        int offset = (int) Math.min(requestedOffset, Integer.MAX_VALUE);
        return new BookingPage(bookingMapper.findPage(normalizedStatus, date, normalizedEquipmentId,
                normalizedKeyword, pageSize, offset), bookingMapper.countPage(normalizedStatus, date,
                normalizedEquipmentId, normalizedKeyword), pageNumber, pageSize);
    }

    @Transactional
    public Booking create(Booking booking, Long applicantId) {
        Equipment equipment = equipmentMapper.lockById(booking.getEquipmentId());
        if (equipment == null) {
            throw new IllegalArgumentException("设备不存在");
        }

        validateBookingTime(booking);
        LocalTime endTime = booking.getStartTime().plusMinutes(booking.getDurationMinutes());
        if (scheduleService.hasConflict(booking.getEquipmentId(), booking.getBookingDate(),
                booking.getStartTime(), endTime)) {
            throw new IllegalArgumentException("该时段已有预约，请使用智能建议选择空闲时段");
        }

        if (booking.getPriority() == null || booking.getPriority().isBlank()) {
            booking.setPriority("中");
        }
        if (!List.of("低", "中", "高").contains(booking.getPriority())) {
            throw new IllegalArgumentException("无效的预约优先级");
        }

        booking.setApplicantId(applicantId);
        bookingMapper.insert(booking);
        return booking;
    }

    private void validateBookingTime(Booking booking) {
        LocalDate date = booking.getBookingDate();
        LocalTime startTime = booking.getStartTime();
        int duration = booking.getDurationMinutes();

        if (date.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("预约日期不能早于今天");
        }
        if (duration <= 0 || duration > MAX_DURATION_MINUTES) {
            throw new IllegalArgumentException("使用时长应在 1 至 360 分钟之间");
        }
        if (startTime.isBefore(OPENING_TIME) || startTime.isAfter(LAST_START_TIME)) {
            throw new IllegalArgumentException("可预约时间为 08:00 至 18:00");
        }
        if (date.equals(LocalDate.now()) && !startTime.isAfter(LocalTime.now())) {
            throw new IllegalArgumentException("预约开始时间必须晚于当前时间");
        }

        LocalTime endTime = startTime.plusMinutes(duration);
        if (endTime.isAfter(CLOSING_TIME)) {
            throw new IllegalArgumentException("预约结束时间不能晚于 20:00");
        }
    }

    @Transactional
    public void updateStatus(Long id, String status, String note) {
        if (!DECISION_STATUSES.contains(status)) {
            throw new IllegalArgumentException("无效的审批状态");
        }
        if (bookingMapper.updatePendingStatus(id, status, note) == 0) {
            throw new IllegalArgumentException("预约不存在或已处理");
        }
    }

    @Transactional
    public void deletePending(Long id, Long userId, boolean administrator) {
        if (bookingMapper.deletePending(id, userId, administrator) == 0) {
            throw new IllegalArgumentException("预约不存在、已处理或无权撤销");
        }
    }
}
