package cn.liqiqi.labflow.service;

import cn.liqiqi.labflow.entity.Equipment;
import cn.liqiqi.labflow.mapper.EquipmentMapper;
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
