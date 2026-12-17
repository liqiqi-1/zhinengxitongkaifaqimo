package cn.chenyuanhang.labflow.service;
import cn.chenyuanhang.labflow.common.PermissionDeniedException; import cn.chenyuanhang.labflow.entity.User; import cn.chenyuanhang.labflow.mapper.UserMapper; import org.springframework.stereotype.Service;
@Service public class AuthService {
    private final UserMapper userMapper; private final PasswordService passwordService;
    public AuthService(UserMapper u,PasswordService p){userMapper=u;passwordService=p;}
    public User login(String username,String password){User u=userMapper.findByUsername(username);if(u==null||!passwordService.matches(password,u.getPassword()))throw new IllegalArgumentException("账号或密码不正确");u.setPassword(null);return u;}
    public void requireAdministrator(Long id){User u=userMapper.findById(id);if(u==null||!"管理员".equals(u.getRole()))throw new PermissionDeniedException("只有实验室管理员可以审批预约");}
}
