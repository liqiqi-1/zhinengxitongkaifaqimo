package cn.chenyuanhang.labflow.service;
import cn.chenyuanhang.labflow.entity.*; import cn.chenyuanhang.labflow.mapper.*; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import java.time.*; import java.util.List;
@Service public class BookingService {
    private final BookingMapper bookingMapper; private final EquipmentMapper equipmentMapper; private final ScheduleService scheduleService;
    public BookingService(BookingMapper b,EquipmentMapper e,ScheduleService s){bookingMapper=b;equipmentMapper=e;scheduleService=s;}
    public List<Booking> page(String status,LocalDate date,int page,int size){int s=Math.min(Math.max(size,1),50);return bookingMapper.findPage(status,date,s,Math.max(page-1,0)*s);}
    @Transactional public Booking create(Booking b,Long applicantId){if(equipmentMapper.findById(b.getEquipmentId())==null)throw new IllegalArgumentException("设备不存在");if(b.getBookingDate().isBefore(LocalDate.now()))throw new IllegalArgumentException("预约日期不能早于今天");if(b.getStartTime().isBefore(LocalTime.of(8,0))||b.getStartTime().isAfter(LocalTime.of(18,0)))throw new IllegalArgumentException("可预约时间为 08:00 至 18:00");LocalTime end=b.getStartTime().plusMinutes(b.getDurationMinutes());if(end.isAfter(LocalTime.of(20,0)))throw new IllegalArgumentException("预约结束时间不能晚于 20:00");if(scheduleService.hasConflict(b.getEquipmentId(),b.getBookingDate(),b.getStartTime(),end))throw new IllegalArgumentException("该时段已有预约，请使用智能建议选择空闲时段");b.setApplicantId(applicantId);bookingMapper.insert(b);return b;}
    @Transactional public void updateStatus(Long id,String status,String note){if(!List.of("已通过","已驳回","冲突").contains(status))throw new IllegalArgumentException("无效的审批状态");if(bookingMapper.updateStatus(id,status,note)==0)throw new IllegalArgumentException("预约记录不存在");}
    @Transactional public void deletePending(Long id){if(bookingMapper.deletePending(id)==0)throw new IllegalArgumentException("只有待审核预约可以撤销");}
}
