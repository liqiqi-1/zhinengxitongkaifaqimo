package cn.chenyuanhang.labflow.mapper;
import cn.chenyuanhang.labflow.entity.Equipment; import org.apache.ibatis.annotations.*; import java.util.List;
@Mapper public interface EquipmentMapper {
    @Select("SELECT id,name,code,category,location,status,manager,daily_capacity,demand_level,DATE_FORMAT(next_maintenance,'%Y-%m-%d') AS next_maintenance FROM equipment WHERE status<>'停用' ORDER BY id") List<Equipment> findAll();
    @Select("SELECT id,name,code,category,location,status,manager,daily_capacity,demand_level,DATE_FORMAT(next_maintenance,'%Y-%m-%d') AS next_maintenance FROM equipment WHERE id=#{id}") Equipment findById(Long id);
}
