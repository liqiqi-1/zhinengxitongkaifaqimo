package cn.chenyuanhang.labflow.service;
import cn.chenyuanhang.labflow.entity.*; import cn.chenyuanhang.labflow.mapper.*; import org.springframework.stereotype.Service; import java.time.*; import java.util.*;
@Service public class ScheduleService {
    private static final List<LocalTime> CANDIDATES=List.of(LocalTime.of(8,0),LocalTime.of(9,30),LocalTime.of(11,0),LocalTime.of(13,30),LocalTime.of(15,0),LocalTime.of(16,30),LocalTime.of(18,0));
    private final BookingMapper bookingMapper; private final EquipmentMapper equipmentMapper;
    public ScheduleService(BookingMapper b,EquipmentMapper e){bookingMapper=b;equipmentMapper=e;}
    public boolean hasConflict(Long id,LocalDate date,LocalTime start,LocalTime end){return bookingMapper.findForSchedule(id,date).stream().anyMatch(b->overlaps(start,end,b.getStartTime(),b.getEndTime()));}
    public List<SlotSuggestion> suggest(Long id,LocalDate date,int duration,String priority){
        Equipment e=equipmentMapper.findById(id); if(e==null)throw new IllegalArgumentException("设备不存在"); if(duration<=0||duration>360)throw new IllegalArgumentException("使用时长应在 1 至 360 分钟之间"); List<Booking> booked=bookingMapper.findForSchedule(id,date); List<SlotSuggestion> out=new ArrayList<>();
        for(LocalTime start:CANDIDATES){LocalTime end=start.plusMinutes(duration);if(end.isAfter(LocalTime.of(20,0)))continue;boolean conflict=booked.stream().anyMatch(b->overlaps(start,end,b.getStartTime(),b.getEndTime()));if(conflict){out.add(new SlotSuggestion(start,end,0,"已有占用",List.of("与现有预约时间重叠"),false));continue;}int score=55;List<String> reasons=new ArrayList<>(List.of("时段完整可用"));if(start.isAfter(LocalTime.of(8,30))&&start.isBefore(LocalTime.of(16,0))){score+=12;reasons.add("处于设备推荐使用时段");}if("低".equals(e.getDemandLevel())){score+=8;reasons.add("当前设备排队压力较低");}else if("高".equals(e.getDemandLevel())&&start.isBefore(LocalTime.of(13,0))){score+=8;reasons.add("高需求设备优先安排在上午");}if("高".equals(priority)&&start.isBefore(LocalTime.of(14,0))){score+=10;reasons.add("高优先级申请优先靠前安排");}if(booked.stream().noneMatch(b->start.isBefore(b.getEndTime().plusMinutes(15))&&end.plusMinutes(15).isAfter(b.getStartTime()))){score+=5;reasons.add("与相邻预约留出缓冲");}out.add(new SlotSuggestion(start,end,Math.min(score,99),score>=80?"优先推荐":"可选",reasons,true));}
        out.sort(Comparator.comparing(SlotSuggestion::available).reversed().thenComparing(Comparator.comparingInt(SlotSuggestion::score).reversed())); return out;
    }
    private boolean overlaps(LocalTime a,LocalTime b,LocalTime c,LocalTime d){return a.isBefore(d)&&b.isAfter(c);}
}
