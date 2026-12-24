package cn.liqiqi.labflow.controller;

import cn.liqiqi.labflow.common.ApiResponse;
import cn.liqiqi.labflow.entity.Booking;
import cn.liqiqi.labflow.entity.BookingPage;
import cn.liqiqi.labflow.service.AuthService;
import cn.liqiqi.labflow.service.BookingService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
    private final BookingService bookingService;
    private final AuthService authService;

    public BookingController(BookingService bookingService, AuthService authService) {
        this.bookingService = bookingService;
        this.authService = authService;
    }

    @GetMapping
    public ApiResponse<BookingPage> page(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) LocalDate date,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long equipmentId,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(bookingService.page(status, date, keyword, equipmentId, page, size));
    }

    @PostMapping
    public ApiResponse<Booking> create(@Valid @RequestBody Booking booking, HttpSession session) {
        Long applicantId = (Long) session.getAttribute("userId");
        return ApiResponse.ok("预约申请已提交", bookingService.create(booking, applicantId));
    }

    @PutMapping("/{id}/status")
    public ApiResponse<Void> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> payload,
                                          HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        authService.requireAdministrator(userId);
        bookingService.updateStatus(id, payload.get("status"), payload.getOrDefault("note", ""));
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        bookingService.deletePending(id, userId, authService.isAdministrator(userId));
        return ApiResponse.ok(null);
    }
}
