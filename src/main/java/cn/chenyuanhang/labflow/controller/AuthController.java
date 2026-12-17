package cn.chenyuanhang.labflow.controller;
import cn.chenyuanhang.labflow.common.ApiResponse; import cn.chenyuanhang.labflow.entity.User; import cn.chenyuanhang.labflow.service.AuthService; import jakarta.servlet.http.HttpSession; import jakarta.validation.Valid; import jakarta.validation.constraints.NotBlank; import org.springframework.validation.annotation.Validated; import org.springframework.web.bind.annotation.*; import java.util.Map;
@RestController @RequestMapping("/api/auth") @Validated public class AuthController {
    private final AuthService service; public AuthController(AuthService s){service=s;}
    @PostMapping("/login") public ApiResponse<?> login(@Valid @RequestBody LoginRequest req,HttpSession session){User u=service.login(req.username(),req.password());session.setAttribute("userId",u.getId());return ApiResponse.ok(Map.of("user",u));}
    @PostMapping("/logout") public ApiResponse<Void> logout(HttpSession session){session.invalidate();return ApiResponse.ok(null);}
    public record LoginRequest(@NotBlank(message="请输入账号") String username,@NotBlank(message="请输入密码") String password){}
}
