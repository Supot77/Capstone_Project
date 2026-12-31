# Class Diagram (แปลงจาก The Last Project Diagram-ER)

เอกสารนี้แปลง Entity-Relationship Diagram จาก [The Last Project Diagram-ER.jpg](./The%20Last%20Project%20Diagram-ER.jpg) เป็น **UML Class Diagram** โดยเก็บ Entity ทั้ง 10 ตัวและ Attribute ทั้งหมดจากภาพต้นฉบับ พร้อมเพิ่ม Data Types, Methods และความสัมพันธ์ (Relationships + Multiplicities)

## 1. Mermaid Class Diagram

```mermaid
classDiagram
    direction TB

    class Department {
        +int id
        +string name
        +string short_name
        +getQuotaSummary() DepartmentQuota[]
    }

    class DepartmentQuota {
        +int id
        +int department_id
        +string room_model
        +int quota_limit
        +int count_unit
        +isOverQuota() bool
        +getRemainingQuota() int
    }

    class User {
        +int id
        +int department_id
        +string first_name
        +string last_name
        +string line_id
        +string email
        +string role
        +string tech_group
        +getFullName() string
    }

    class Household {
        +int id
        +int user_id
        +int member_count
        +string pet_type
        +int pet_count
        +bool has_young_child
        +string work_shift
        +string cluster_group
        +string preferences
        +updateMemberCount() void
        +matchesUnitRules(unit: HousingUnit) bool
    }

    class HouseholdMember {
        +int id
        +int household_id
        +string first_name
        +string last_name
        +string relation
        +string member_type
        +bool is_young_child
        +getFullName() string
    }

    class HousingUnit {
        +int id
        +string unit_code
        +string building_code
        +string unit_type
        +string room_model
        +int max_residents
        +string occupancy_status
        +string pet_rule
        +string repair_status
        +float distance_to_work
        +float map_x
        +float map_y
        +isAvailable() bool
        +canAccommodate(household: Household) bool
    }

    class Allocation {
        +int id
        +int household_id
        +int housing_unit_id
        +string approval_status
        +bool is_over_quota
        +string over_quota_reason
        +date move_in_date
        +date move_out_date
        +int ai_rank
        +float match_score
        +float fairness_score
        +confirm(admin: User) void
        +reject(reason: string) void
        +checkOut(date: date) void
    }

    class MaintenanceRequest {
        +int id
        +int housing_unit_id
        +int reported_by_user_id
        +string ticket_no
        +string channel
        +string category
        +string repair_type
        +string spot_in_unit
        +string urgency
        +string detail
        +string tech_team
        +string status
        +string hold_reason
        +float cost_actual
        +int rating_stars
        +extractFieldsWithLLM() void
        +putOnHold(reason: string) void
        +complete(cost: float) void
        +rate(stars: int) void
    }

    class JobRequestJR {
        +int id
        +int maintenance_request_id
        +string material_estimate
        +float cost_estimate
        +date handover_date
        +string jr_status
        +approveEstimate() void
        +markHandover(date: date) void
    }

    class PMSchedule {
        +int id
        +int housing_unit_id
        +string checkpoint_name
        +string tech_team
        +int interval_months
        +date last_done_date
        +date next_due_date
        +string last_result
        +string postpone_reason
        +calculateNextDueDate() date
        +recordInspection(result: string) void
        +postpone(newDate: date, reason: string) void
    }

    %% Relationships
    Department "1" --> "0..*" User : employs
    Department "1" *-- "0..*" DepartmentQuota : defines
    User "1" --> "0..1" Household : heads
    Household "1" *-- "1..*" HouseholdMember : contains
    Household "1" --> "0..*" Allocation : requests / occupies
    HousingUnit "1" --> "0..*" Allocation : assigned in
    HousingUnit "1" --> "0..*" MaintenanceRequest : has
    User "1" --> "0..*" MaintenanceRequest : reports
    MaintenanceRequest "1" --> "0..1" JobRequestJR : generates
    HousingUnit "1" --> "0..*" PMSchedule : scheduled for
```

## 2. สรุปการแปลงและข้อสังเกตจากภาพ ER ต้นฉบับ

1. **ลด Attribute ที่ซ้ำในภาพ ER**:
   - `HousingUnit`: ในภาพ ER มี `occupancy_status` ซ้ำ 2 จุด → รวมเหลือ 1 Attribute และปรับ `map_Y` เป็น `map_y` ให้สอดคล้องกับ `map_x`
   - `Allocation`: ในภาพ ER มี `approval_status`, `move_in_date`, `move_out_date` ซ้ำอย่างละ 2 จุด → รวมเหลืออย่างละ 1 Attribute
2. **การเชื่อมความสัมพันธ์ (Foreign Keys & Multiplicities)**:
   - ภาพ ER ต้นฉบับยังไม่ได้ลากเส้นความสัมพันธ์ระหว่าง Entity จึงเพิ่ม FK และ Multiplicity ตามโครงสร้างโดเมนของระบบ:
     - `Department` ↔ `DepartmentQuota` (Composition: โควตาขึ้นกับแผนกและ `room_model`)
     - `Household` ↔ `HouseholdMember` (Composition: สมาชิกในครัวเรือน)
     - `Household` ↔ `Allocation` ↔ `HousingUnit` (ตารางจัดสรรที่พักและประวัติเข้า-ออก)
     - `HousingUnit` ↔ `MaintenanceRequest` ↔ `JobRequestJR` (การแจ้งซ่อมและการเปิดใบงาน JR)
     - `HousingUnit` ↔ `PMSchedule` (ตารางตรวจเช็กเชิงป้องกันรายยูนิต)
3. **ข้อควรระวังตามขอบเขตโครงงาน (`AGENTS.md`)**:
   - `User.tech_group` และ `tech_team` ใน `MaintenanceRequest` / `PMSchedule` ใช้สำหรับระบุกลุ่มงาน/ทีมช่างที่รับผิดชอบในข้อมูล ไม่ใช่การเปิดบัญชีล็อกอินของช่าง (technician accounts ถูกตัดออกจากขอบเขตระบบ)
