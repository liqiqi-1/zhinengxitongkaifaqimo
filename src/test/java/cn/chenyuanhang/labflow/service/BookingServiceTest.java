package cn.chenyuanhang.labflow.service;

import cn.chenyuanhang.labflow.entity.Booking;
import cn.chenyuanhang.labflow.entity.Equipment;
import cn.chenyuanhang.labflow.mapper.BookingMapper;
import cn.chenyuanhang.labflow.mapper.EquipmentMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class BookingServiceTest {
    private final List<Booking> existingBookings = new ArrayList<>();
    private int insertedBookings;
    private Equipment equipment;
    private BookingService bookingService;

    @BeforeEach
    void setUp() {
        existingBookings.clear();
        insertedBookings = 0;

        equipment = new Equipment();
        equipment.setId(1L);
        equipment.setDemandLevel("低");

        EquipmentMapper equipmentMapper = (EquipmentMapper) Proxy.newProxyInstance(
                EquipmentMapper.class.getClassLoader(), new Class<?>[]{EquipmentMapper.class},
                (proxy, method, arguments) -> switch (method.getName()) {
                    case "lockById", "findById" -> equipment;
                    case "findAll" -> List.of(equipment);
                    default -> throw new UnsupportedOperationException(method.getName());
                });

        BookingMapper bookingMapper = (BookingMapper) Proxy.newProxyInstance(
                BookingMapper.class.getClassLoader(), new Class<?>[]{BookingMapper.class},
                (proxy, method, arguments) -> switch (method.getName()) {
                    case "findForSchedule" -> List.copyOf(existingBookings);
                    case "insert" -> {
                        insertedBookings++;
                        yield 1;
                    }
                    case "updatePendingStatus", "deletePending" -> 1;
                    case "findPage", "findNextByDate", "findPending" -> List.of();
                    case "countByDate", "countPending", "countConflicts" -> 0;
                    default -> throw new UnsupportedOperationException(method.getName());
                });

        ScheduleService scheduleService = new ScheduleService(bookingMapper, equipmentMapper);
        bookingService = new BookingService(bookingMapper, equipmentMapper, scheduleService);
    }

    @Test
    void createsAValidatedPendingBooking() {
        Booking booking = booking(LocalDate.now().plusDays(1), LocalTime.of(9, 30), 90);

        bookingService.create(booking, 7L);

        assertEquals(7L, booking.getApplicantId());
        assertEquals("中", booking.getPriority());
        assertEquals(1, insertedBookings);
    }

    @Test
    void rejectsAnOverlappingBookingWithoutInserting() {
        Booking existing = booking(LocalDate.now().plusDays(1), LocalTime.of(9, 0), 90);
        existing.setEndTime(LocalTime.of(10, 30));
        existingBookings.add(existing);
        Booking requested = booking(LocalDate.now().plusDays(1), LocalTime.of(9, 30), 60);

        assertThrows(IllegalArgumentException.class, () -> bookingService.create(requested, 7L));
        assertEquals(0, insertedBookings);
    }

    @Test
    void rejectsAStartTimeThatHasAlreadyPassedToday() {
        assumeTrue(LocalTime.now().isAfter(LocalTime.of(8, 2))
                && LocalTime.now().isBefore(LocalTime.of(20, 0)));

        LocalTime pastStart = LocalTime.now().minusMinutes(2).withSecond(0).withNano(0);
        if (pastStart.isBefore(LocalTime.of(8, 0))) {
            pastStart = LocalTime.of(8, 0);
        }
        if (pastStart.isAfter(LocalTime.of(18, 0))) {
            pastStart = LocalTime.of(18, 0);
        }
        Booking booking = booking(LocalDate.now(), pastStart, 60);

        assertThrows(IllegalArgumentException.class, () -> bookingService.create(booking, 7L));
        assertEquals(0, insertedBookings);
    }

    @Test
    void rejectsUnsupportedApprovalStates() {
        assertThrows(IllegalArgumentException.class,
                () -> bookingService.updateStatus(10L, "等待中", ""));
    }

    private Booking booking(LocalDate date, LocalTime startTime, int duration) {
        Booking booking = new Booking();
        booking.setEquipmentId(1L);
        booking.setBookingDate(date);
        booking.setStartTime(startTime);
        booking.setDurationMinutes(duration);
        booking.setPurpose("实验样品处理");
        return booking;
    }
}
