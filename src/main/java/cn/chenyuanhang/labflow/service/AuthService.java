package cn.chenyuanhang.labflow.service;

import cn.chenyuanhang.labflow.common.PermissionDeniedException;
import cn.chenyuanhang.labflow.entity.User;
import cn.chenyuanhang.labflow.mapper.UserMapper;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
    private static final String ADMIN_ROLE = "管理员";

    private final UserMapper userMapper;
    private final PasswordService passwordService;

    public AuthService(UserMapper userMapper, PasswordService passwordService) {
        this.userMapper = userMapper;
        this.passwordService = passwordService;
    }

    public User login(String username, String password) {
        User user = userMapper.findByUsername(username);
        if (user == null || !passwordService.matches(password, user.getPassword())) {
            throw new IllegalArgumentException("账号或密码不正确");
        }
        user.setPassword(null);
        return user;
    }

    public void requireAdministrator(Long userId) {
        if (!isAdministrator(userId)) {
            throw new PermissionDeniedException("只有实验室管理员可以审批预约");
        }
    }

    public boolean isAdministrator(Long userId) {
        User user = userMapper.findById(userId);
        return user != null && ADMIN_ROLE.equals(user.getRole());
    }
}
