package cn.chenyuanhang.labflow.service;
import cn.chenyuanhang.labflow.entity.DashboardSummary; import cn.chenyuanhang.labflow.mapper.*; import org.springframework.stereotype.Service; import java.time.LocalDate;
@Service public class DashboardService {private final EquipmentMapper e;private final BookingMapper b;public DashboardService(EquipmentMapper e,BookingMapper b){this.e=e;this.b=b;}public DashboardSummary summary(LocalDate d){return new DashboardSummary(e.findAll().size(),b.countByDate(d),b.countPending(),b.countConflicts(d),b.findNextByDate(d),b.findPending());}}
