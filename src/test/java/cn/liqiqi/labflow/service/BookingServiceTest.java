package cn.liqiqi.labflow.service;

import cn.liqiqi.labflow.entity.Booking;
import cn.liqiqi.labflow.entity.Equipment;
import cn.liqiqi.labflow.mapper.BookingMapper;
import cn.liqiqi.labflow.mapper.EquipmentMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class BookingServiceTest {
    private final List<Booking> existingBookings = new ArrayList<>();
    private int insertedBookings;
    private Object[] pageArguments;
    private Equipment equipment;
    private BookingService bookingService;

    @BeforeEach
    void setUp() {
        existingBookings.clear();
        insertedBookings = 0;
        pageArguments = null;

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
                    case "findPage" -> {
                        pageArguments = arguments.clone();
                        yield List.of();
                    }
                    case "findNextByDate", "findPending" -> List.of();
                    case "countByDate", "countPending", "countConflicts" -> 0;
                    case "countPage" -> 23L;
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

    @Test
    void pagesScheduleRecordsByEquipmentAndTrimsTheSearchTerm() {
        LocalDate date = LocalDate.now().plusDays(1);

        var result = bookingService.page(null, date, "  冷冻离心机  ", 1L, 2, 10);

        assertEquals(23, result.total());
        assertEquals(2, result.page());
        assertEquals("冷冻离心机", pageArguments[3]);
        assertEquals(1L, pageArguments[2]);
        assertEquals(10, pageArguments[4]);
        assertEquals(10, pageArguments[5]);
    }

    @Test
    void ignoresANonPositiveEquipmentFilter() {
        bookingService.page(" ", null, " ", 0L, 1, 10);

        assertNull(pageArguments[0]);
        assertNull(pageArguments[2]);
        assertNull(pageArguments[3]);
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
