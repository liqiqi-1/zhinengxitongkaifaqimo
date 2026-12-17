package cn.chenyuanhang.labflow.controller;
import cn.chenyuanhang.labflow.common.ApiResponse; import cn.chenyuanhang.labflow.entity.Booking; import cn.chenyuanhang.labflow.service.*; import jakarta.servlet.http.HttpSession; import jakarta.validation.Valid; import org.springframework.web.bind.annotation.*; import java.time.LocalDate; import java.util.*;
@RestController @RequestMapping("/api/bookings") public class BookingController {
    private final BookingService service; private final AuthService auth;
    public BookingController(BookingService s,AuthService a){service=s;auth=a;}
    @GetMapping public ApiResponse<List<Booking>> page(@RequestParam(required=false) String status,@RequestParam(required=false) LocalDate date,@RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="20") int size){return ApiResponse.ok(service.page(status,date,page,size));}
    @PostMapping public ApiResponse<Booking> create(@Valid @RequestBody Booking b,HttpSession session){return ApiResponse.ok("预约申请已提交",service.create(b,(Long)session.getAttribute("userId")));}
    @PutMapping("/{id}/status") public ApiResponse<Void> update(@PathVariable Long id,@RequestBody Map<String,String> p,HttpSession session){auth.requireAdministrator((Long)session.getAttribute("userId"));service.updateStatus(id,p.get("status"),p.getOrDefault("note",""));return ApiResponse.ok(null);}
    @DeleteMapping("/{id}") public ApiResponse<Void> delete(@PathVariable Long id){service.deletePending(id);return ApiResponse.ok(null);}
}
