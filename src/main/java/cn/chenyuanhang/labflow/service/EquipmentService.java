package cn.chenyuanhang.labflow.service;

import cn.chenyuanhang.labflow.entity.Equipment;
import cn.chenyuanhang.labflow.mapper.EquipmentMapper;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class EquipmentService {
    private final EquipmentMapper equipmentMapper;

    public EquipmentService(EquipmentMapper equipmentMapper) {
        this.equipmentMapper = equipmentMapper;
    }

    public List<Equipment> list() {
        return equipmentMapper.findAll();
    }
}
