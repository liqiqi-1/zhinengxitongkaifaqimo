package cn.chenyuanhang.labflow.mapper;

import cn.chenyuanhang.labflow.entity.User;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface UserMapper {
    @Select("SELECT id, username, password, display_name, role, avatar_color"
            + " FROM sys_user WHERE username = #{username} LIMIT 1")
    User findByUsername(String username);

    @Select("SELECT id, username, password, display_name, role, avatar_color"
            + " FROM sys_user WHERE id = #{id}")
    User findById(Long id);
}
