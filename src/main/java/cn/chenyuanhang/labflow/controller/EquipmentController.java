package cn.chenyuanhang.labflow.controller;
import cn.chenyuanhang.labflow.common.ApiResponse; import cn.chenyuanhang.labflow.entity.Equipment; import cn.chenyuanhang.labflow.service.EquipmentService; import org.springframework.web.bind.annotation.*; import java.util.List;
@RestController @RequestMapping("/api/equipment") public class EquipmentController {private final EquipmentService service;public EquipmentController(EquipmentService s){service=s;}@GetMapping public ApiResponse<List<Equipment>> list(){return ApiResponse.ok(service.list());}}
