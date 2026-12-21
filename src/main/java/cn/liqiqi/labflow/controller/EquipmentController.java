package cn.liqiqi.labflow.controller;

import cn.liqiqi.labflow.common.ApiResponse;
import cn.liqiqi.labflow.entity.Equipment;
import cn.liqiqi.labflow.service.EquipmentService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/equipment")
public class EquipmentController {
    private final EquipmentService equipmentService;

    public EquipmentController(EquipmentService equipmentService) {
        this.equipmentService = equipmentService;
    }

    @GetMapping
    public ApiResponse<List<Equipment>> list() {
        return ApiResponse.ok(equipmentService.list());
    }
}
