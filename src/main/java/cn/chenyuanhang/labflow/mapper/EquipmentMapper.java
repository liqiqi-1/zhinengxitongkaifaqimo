package cn.chenyuanhang.labflow.mapper;

import cn.chenyuanhang.labflow.entity.Equipment;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface EquipmentMapper {
    String EQUIPMENT_COLUMNS = "id, name, code, category, location, status, manager, daily_capacity, "
            + "demand_level, DATE_FORMAT(next_maintenance, '%Y-%m-%d') AS next_maintenance";

    @Select("SELECT " + EQUIPMENT_COLUMNS + " FROM equipment WHERE status <> '停用' ORDER BY id")
    List<Equipment> findAll();

    @Select("SELECT " + EQUIPMENT_COLUMNS + " FROM equipment WHERE id = #{id}")
    Equipment findById(Long id);

    @Select("SELECT " + EQUIPMENT_COLUMNS + " FROM equipment WHERE id = #{id} FOR UPDATE")
    Equipment lockById(Long id);
}
