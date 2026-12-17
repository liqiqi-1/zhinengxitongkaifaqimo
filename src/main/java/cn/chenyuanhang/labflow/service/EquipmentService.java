package cn.chenyuanhang.labflow.service;
import cn.chenyuanhang.labflow.entity.Equipment; import cn.chenyuanhang.labflow.mapper.EquipmentMapper; import org.springframework.stereotype.Service; import java.util.List;
@Service public class EquipmentService { private final EquipmentMapper mapper; public EquipmentService(EquipmentMapper m){mapper=m;} public List<Equipment> list(){return mapper.findAll();} }
