package cn.chenyuanhang.labflow.config;

import cn.chenyuanhang.labflow.common.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class LoginInterceptor implements HandlerInterceptor {
    private final ObjectMapper objectMapper;
    public LoginInterceptor(ObjectMapper objectMapper) { this.objectMapper = objectMapper; }
    @Override public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) return true;
        HttpSession session = request.getSession(false);
        if (session != null && session.getAttribute("userId") != null) return true;
        response.setStatus(401); response.setContentType("application/json;charset=UTF-8");
        objectMapper.writeValue(response.getWriter(), ApiResponse.fail("请先登录后再访问工作台"));
        return false;
    }
}
