---
title: โครงสร้างสถาปัตยกรรม ER Diagram, Class Diagram และ Sequence Diagram ทั้งระบบ (SCG ทุ่งสง)
type: architecture-blueprint
project: scg-housing-capstone
scope_baseline: Proposal_Housing_Management_01Dec2026_Merge (13 Dec 2026) + advisor-review-2026-12-08
updated: 2026-12-16
tags:
  - architecture
  - er-diagram
  - class-diagram
  - sequence-diagram
  - blueprint
---

# โครงสร้าง ER Diagram, Class Diagram และ Sequence Diagram ของระบบบริหารจัดการที่พักอาศัยสวัสดิการพนักงาน (SCG ทุ่งสง)

> **เอกสารอ้างอิงหลัก (Authoritative Scope Baseline):**
> - **ข้อเสนอโครงการฉบับ Merge ล่าสุด (13 ธ.ค. 2569):** [Proposal_Housing_Management_01Dec2026_Merge.docx](../proposal/Proposal_Housing_Management_01Dec2026_Merge.docx) — ครอบคลุม 16 ฟังก์ชัน (41 คะแนนเสนอ: Software 17, AI 16, Integration 8)
> - **แผนภาพไหลงานและกลุ่มผู้ใช้ 4 กลุ่ม (ตรวจอาจารย์ 8 ธ.ค. 2569):** [system-flow-diagrams.html](advisor-review-2026-12-08/system-flow-diagrams.html)
> - **รายงานประชุมเก็บความต้องการรอบที่ 1 (1 ธ.ค. 2569):** [2026-12-01-meeting-minutes-and-requirements-summary.md](../requirements/2026-12-01-meeting-minutes-and-requirements-summary.md) และ [2026-12-01-meeting-requirements-diff-and-confirmations.md](../requirements/2026-12-01-meeting-requirements-diff-and-confirmations.md)
> - **แนวทางวิศวกรรมฐานข้อมูล AI และงานอัตโนมัติ:** [04-data-api-and-web.md](../handbook/source/04-data-api-and-web.md), [05-clustering-and-allocation.md](../handbook/source/05-clustering-and-allocation.md), [06-llm-and-evaluation.md](../handbook/source/06-llm-and-evaluation.md), [07-automation-testing-and-delivery.md](../handbook/source/07-automation-testing-and-delivery.md)

---

## 0. กฎการออกแบบและขอบเขตข้อเท็จจริง (Design Conventions & Fact Boundaries)

### 0.1 ข้อเท็จจริงที่ยืนยันแล้วเทียบกับพารามิเตอร์ที่รอยืนยันจาก SCG
เพื่อไม่ให้เกิดการคาดเดาตัวเลขหรือระเบียบบริษัทที่ยังไม่ได้รับอนุมัติ เอกสารนี้แยก **ข้อเท็จจริงตามขอบเขตเอกสาร (Observed Facts)** ออกจาก **ค่าพารามิเตอร์ที่ต้องตั้งเป็น Config และรอยืนยัน (Pending SCG Confirmations)** อย่างชัดเจน:

| หมวด | ข้อเท็จจริงที่ยึดตามเอกสารฉบับ Merge (13 ธ.ค. 2569) | ค่าพารามิเตอร์/นโยบายที่ต้องทำเป็น Config (รอยืนยันจาก SCG/อาจารย์) |
| :--- | :--- | :--- |
| **กลุ่มผู้ใช้ (4 กลุ่ม / 5 บทบาทสิทธิ์)** | 1) `ADMIN` (แอดมิน HR)<br>2) `EXECUTIVE` (ผู้บริหาร: อนุมัติห้องว่างและโมเดลพิเศษ + ดูรายงาน)<br>3) `HR_HEAD` (หัวหน้า HR: อนุมัติใบ JR + ดูรายงาน)<br>4) `TECHNICIAN` (ช่าง 3 กลุ่ม: `ELECTRICAL`, `CIVIL`, `SERVICE`)<br>5) `RESIDENT` (พนักงานผู้พักอาศัย) | • ยืนยันการแบ่งปุ่มอนุมัติระหว่าง `EXECUTIVE` vs `HR_HEAD` ในรอบตรวจถัดไป<br>• ขอบเขตการเห็นรายละเอียดส่วนบุคคลผู้พักบนผังโซนของ `EXECUTIVE`/`HR_HEAD` |
| **4 ฟีเจอร์หลัก (End-to-End Flows)** | **F1** ก่อนเข้าพัก: จัดสรร AI (K-Means + CP-SAT) + โมเดลพิเศษ + ซ่อมใหญ่ก่อนเข้าพัก & ใบ JR<br>**F2** ระหว่างพัก: แจ้งซ่อมผ่านกลุ่ม LINE เดิม (Bot + LLM 3 โมเดล + Manual Fallback) + จ่ายงานช่าง 3 กลุ่ม + ใบ JR + ค่าใช้จ่ายจริง + ผู้พักรับงาน/ให้ดาว<br>**F3** บำรุงรักษาเชิงป้องกันตามรอบ (แจ้งเตือนช่าง + เปิดงานซ่อมเมื่อพบชำรุด + Outbox/Email)<br>**F4** ข้อมูลผู้พัก/สมาชิกญาติ/สัตว์เลี้ยง (บ้าน vs หอ) และผังโซน/Heatmap | • ไฟล์ Excel โมเดลบ้านพัก (เช่น ประเภท E), สูตรโควตา Plan vs Actual และกติกาหอพัก<br>• เกณฑ์วงเงินขอออก **ใบ JR (`JR_COST_THRESHOLD_THB`)** *(ตัวเลข 5,000 บาทในประชุมเป็นเพียงตัวอย่าง)*<br>• โควตาความจุคน, บุคคลภายนอก และจำนวนสุนัข/แมวแยกบ้านพัก vs หอพัก<br>• เกณฑ์จำนวนวันแจ้งเตือนล่วงหน้า (PM) และเกณฑ์งานซ่อมค้างนาน<br>• การใช้ LINE กลุ่มเดิม vs LINE OA และการรับรองคะแนน 41 คะแนนฉบับปรับปรุงโดยอาจารย์ |
| **ขอบเขตที่ตัดออก (Out of Scope)** | • หน้าพนักงานยื่นคำร้องขอเข้าพักเองในระบบ (ขอผ่านที่ประชุมนอกระบบเหมือนเดิม)<br>• ระบบแจ้งเตือนผู้มาติดต่อที่ป้อมยาม / บัญชี รปภ.<br>• Fine-tune LLM, คัดแยกภาพ/เสียง, NLP จัดกลุ่มซ่อมซ้ำ, พยากรณ์ความเสียหาย, IoT, GIS Editor, ระบบค่าเช่า/ค่าน้ำค่าไฟ | — |

### 0.2 มาตรฐานการตั้งชื่อให้สอดคล้องกันทั้ง 3 แผนภาพ (Zero-Drift Naming Convention)
เพื่อให้ **ER Diagram ↔ Class Diagram (ทั้ง 2 ระดับ) ↔ Sequence Diagram ↔ โค้ดจริง (Next.js + FastAPI + PostgreSQL)** แปลตรงกันได้ 1:1 โดยไม่สับสน:
- **ตารางและคอลัมน์ใน ER Diagram (PostgreSQL):** ใช้ `snake_case` พหูพจน์สำหรับชื่อตาราง (เช่น `housing_units`, `repair_requests`) และเอกพจน์สำหรับชื่อคอลัมน์ (เช่น `unit_id`, `assigned_tech_group`)
- **Domain Classes (Level 1) และ Design Classes (Level 2 — Python FastAPI/SQLAlchemy/Pydantic):** ใช้ `PascalCase` สำหรับชื่อคลาส (เช่น `HousingUnit`, `RepairRequest`, `AllocationService`) และ `snake_case` สำหรับ attribute/method ให้ตรงกับชื่อคอลัมน์ในฐานข้อมูลและโค้ด Python
- **Sequence Diagram Lifelines & Messages:** ใช้ชื่อคลาสและชื่อเมธอดตรงกับ **System Design Class Diagram (Level 2)** ทุกตัวอักษร และอ้างอิงชื่อตารางตรงกับ **ER Diagram** ทุกจุดที่มีการอ่าน/เขียนฐานข้อมูล

---

## 1. ER Diagram (PostgreSQL Relational Schema — 30 ตาราง 6 Bounded Contexts)

โครงสร้างฐานข้อมูลออกแบบเพื่อรองรับข้อมูลตามช่วงเวลา (`daterange` แบบ `[start, end)`), แยกผลแนะนำของ AI ออกจากข้อมูลการพักอาศัยจริง, แยกผลสกัดดิบของ LLM ออกจากผลที่คนแก้ไข, แยกสถานะการพักอาศัยออกจากสถานะงานซ่อม และใช้ Transactional Outbox Pattern เพื่อกันการส่งแจ้งเตือนตกหล่นหรือส่งซ้ำ

### 1.1 ภาพรวมความสัมพันธ์ทั้งระบบ (ER-00: Master Entity Map — 30 ตาราง)

```mermaid
erDiagram
    %% 1. Identity & Organization (3)
    departments ||--o{ employees : "current_dept"
    employees |o--o| users : "has_account"

    %% 2. Housing, Map & Quotas (4)
    buildings ||--o{ housing_units : "contains"
    housing_units ||--o{ unit_adjacencies : "unit_a"
    housing_units ||--o{ unit_adjacencies : "unit_b"
    departments ||--o{ quota_buckets : "owns_quota"

    %% 3. Households, Entitlements & Occupancy (5)
    employees ||--o| households : "heads"
    households ||--o{ household_members : "includes"
    households ||--o{ household_pets : "keeps"
    employees ||--o{ entitlement_history : "granted_right"
    departments ||--o{ entitlement_history : "origin_dept"
    households ||--o{ occupancy_history : "stays_in"
    housing_units ||--o{ occupancy_history : "occupied_by"
    entitlement_history ||--o{ occupancy_history : "authorizes"

    %% 4. AI Clustering, Optimization & Approval (6)
    feature_snapshots ||--o{ lifestyle_clusters : "generates"
    lifestyle_clusters ||--o{ households : "classifies"
    lifestyle_clusters ||--o{ cluster_compatibility_matrix : "cluster_a"
    lifestyle_clusters ||--o{ cluster_compatibility_matrix : "cluster_b"
    feature_snapshots ||--o{ allocation_runs : "snapshot_input"
    users ||--o{ allocation_runs : "triggers"
    allocation_runs ||--o{ allocation_options : "produces_max_3"
    allocation_options |o--o{ allocation_proposals : "selected_into"
    households ||--o{ allocation_proposals : "proposed_for"
    housing_units ||--o{ allocation_proposals : "target_unit"
    entitlement_history ||--o{ allocation_proposals : "uses_right"
    users ||--o{ allocation_proposals : "proposes_or_approves"
    allocation_proposals |o--o| occupancy_history : "reserves_stay"

    %% 5. Maintenance, LINE Bot, LLM, JR & Acceptance (7)
    users |o--o{ line_inbound_messages : "matched_sender"
    line_inbound_messages |o--o{ llm_extraction_runs : "extracted_from"
    llm_extraction_runs |o--o| repair_requests : "drafted_into"
    housing_units ||--o{ repair_requests : "reported_on"
    users ||--o{ repair_requests : "reports_or_assigned"
    allocation_proposals |o--o{ repair_requests : "pre_occupancy_work"
    repair_requests ||--o{ repair_cost_items : "itemizes"
    repair_requests ||--o{ jr_approvals : "requests_jr"
    users ||--o{ jr_approvals : "submits_or_approves"
    repair_requests ||--o{ repair_status_history : "logs_changes"
    repair_requests ||--o{ repair_acceptances : "reviewed_by_resident"

    %% 6. Preventive Maintenance, Outbox & Audit (5)
    buildings |o--o{ inspection_plans : "building_plan"
    housing_units |o--o{ inspection_plans : "unit_plan"
    inspection_plans ||--o{ inspection_occurrences : "schedules"
    inspection_occurrences |o--o| repair_requests : "spawns_defect_repair"
    inspection_occurrences |o--o| inspection_occurrences : "next_cycle"
    notification_outbox ||--o{ notification_delivery_attempts : "attempts_max_3"
    users |o--o{ audit_events : "performs_action"
```

### 1.2 ER เชิงละเอียด ส่วนที่ 1: บัญชีผู้ใช้ ที่พัก ครัวเรือน โควตา และการจัดสรร AI (ER-01: 18 ตาราง)

```mermaid
erDiagram
    departments {
        bigint department_id PK
        varchar code UK
        varchar name
        boolean is_active
    }

    employees {
        bigint employee_id PK
        varchar employee_code UK
        varchar full_name
        varchar gender "MALE|FEMALE"
        varchar position_level
        bigint current_department_id FK
        varchar work_shift "DAY|NIGHT|ROTATING"
        boolean is_active
    }

    users {
        bigint user_id PK
        bigint employee_id FK "nullable"
        varchar username UK
        varchar password_hash
        varchar role "ADMIN|EXECUTIVE|HR_HEAD|TECHNICIAN|RESIDENT"
        varchar technician_group "ELECTRICAL|CIVIL|SERVICE|NULL"
        varchar email
        varchar line_user_id UK "nullable"
        boolean is_active
        timestamptz created_at
    }

    buildings {
        bigint building_id PK
        varchar building_code UK
        varchar name
        varchar zone_code
        varchar building_type "HOUSE_ZONE|DORM"
    }

    housing_units {
        bigint unit_id PK
        bigint building_id FK
        varchar unit_code UK
        varchar unit_type "HOUSE|DORM"
        varchar house_model_code "e.g. TYPE_E"
        int floor_no
        int approved_capacity "CHECK gt 0"
        int distance_to_work_m
        boolean pets_allowed
        int max_pets_allowed "Config House vs Dorm"
        varchar gender_policy "ALL|MALE|FEMALE"
        varchar occupancy_status "VACANT|RESERVED|OCCUPIED"
        varchar maintenance_status "NORMAL|PRE_OCCUPANCY_REPAIR|MINOR_REPAIR|URGENT|HAZARDOUS|MAJOR_REPAIR"
        boolean is_allocatable
        numeric pos_x
        numeric pos_y
        varchar svg_element_id
    }

    unit_adjacencies {
        bigint unit_a_id PK,FK "CHECK unit_a_id lt unit_b_id"
        bigint unit_b_id PK,FK
        varchar relation_type "LEFT_RIGHT|UP_DOWN|OPPOSITE"
        numeric adjacency_weight
    }

    quota_buckets {
        bigint quota_bucket_id PK
        bigint department_id FK
        varchar unit_type "HOUSE|DORM"
        varchar house_model_code
        varchar counting_unit "HOUSE|ROOM|PERSON"
        int planned_quota "CHECK gte 0"
        daterange effective_range
    }

    households {
        bigint household_id PK
        bigint primary_employee_id FK,UK
        varchar shift_type "DAY|NIGHT|ROTATING"
        int quiet_preference_score "nullable"
        text preference_note
        boolean has_young_children
        bigint lifestyle_cluster_id FK "nullable"
        timestamptz consent_recorded_at
        timestamptz updated_at
    }

    household_members {
        bigint member_id PK
        bigint household_id FK
        varchar full_name
        varchar relation_type "SPOUSE|CHILD|PARENT|IN_LAW|EXTERNAL_APPROVED"
        boolean is_young_child
        boolean is_temporary_visitor "Excludes from capacity"
        daterange effective_range
    }

    household_pets {
        bigint pet_id PK
        bigint household_id FK
        varchar pet_type "DOG|CAT"
        int pet_count "CHECK gt 0"
        daterange effective_range
        varchar policy_note
    }

    entitlement_history {
        bigint entitlement_id PK
        bigint employee_id FK
        bigint origin_department_id FK "Separate from current_dept"
        varchar approved_unit_type "HOUSE|DORM"
        varchar approved_house_model_code
        varchar committee_resolution_ref "Offline approval ref"
        daterange effective_range
        text reason
        bigint updated_by FK
        timestamptz created_at
    }

    occupancy_history {
        bigint occupancy_id PK
        bigint household_id FK "EXCLUDE gist no overlap"
        bigint unit_id FK
        bigint entitlement_id FK
        bigint allocation_proposal_id FK "nullable"
        daterange stay_range "[start, end)"
        varchar status "RESERVED_PRE_HANDOVER|ACTIVE|ENDED"
        timestamptz handover_confirmed_at "nullable"
        bigint handover_by FK "nullable"
        varchar exit_type "MOVE_OUT|TERMINATION|TRANSFER|NULL"
        timestamptz created_at
    }

    feature_snapshots {
        bigint snapshot_id PK
        varchar schema_version
        varchar transformer_version
        jsonb feature_list_json
        int row_count
        boolean is_synthetic
        int random_seed
        timestamptz created_at
    }

    lifestyle_clusters {
        bigint cluster_id PK
        bigint snapshot_id FK
        int k_value
        int random_seed
        varchar cluster_code
        varchar neutral_label
        jsonb centroid_summary_json
        numeric silhouette_score "nullable"
        numeric stability_ari "nullable"
        bigint reviewed_by FK "nullable"
    }

    cluster_compatibility_matrix {
        bigint cluster_a_id PK,FK "Symmetric C[A,B]=C[B,A]"
        bigint cluster_b_id PK,FK
        int compatibility_score
        text rationale
        bigint approved_by FK
    }

    allocation_runs {
        bigint run_id PK
        bigint triggered_by FK
        bigint snapshot_id FK
        varchar data_fingerprint "Stale detection hash"
        jsonb weights_config_json
        int time_limit_sec
        varchar solver_status "OPTIMAL|FEASIBLE|INFEASIBLE|UNKNOWN|MODEL_INVALID"
        jsonb infeasibility_reasons_json
        int solve_duration_ms
        timestamptz created_at
    }

    allocation_options {
        bigint option_id PK
        bigint run_id FK
        int option_rank "CHECK 1 to 3"
        varchar strategy_label
        numeric objective_value
        numeric fairness_gap_score
        jsonb fairness_metrics_json
        jsonb assignments_json "Separate from real occupancy"
        jsonb explanations_json
    }

    allocation_proposals {
        bigint proposal_id PK
        bigint household_id FK
        bigint entitlement_id FK
        bigint target_unit_id FK
        bigint source_option_id FK "nullable"
        boolean is_special_model "Over-quota override flag"
        text special_model_reason "Required if special_model"
        varchar status "DRAFT|PENDING_EXEC_APPROVAL|APPROVED|REJECTED|HANDED_OVER"
        bigint proposed_by FK
        bigint approved_by FK "nullable EXECUTIVE"
        timestamptz approved_at "nullable"
        text decision_note
        varchar idempotency_key UK
        timestamptz created_at
    }

    departments ||--o{ employees : "current_dept"
    employees |o--o| users : "account"
    buildings ||--o{ housing_units : "contains"
    housing_units ||--o{ unit_adjacencies : "unit_a"
    housing_units ||--o{ unit_adjacencies : "unit_b"
    departments ||--o{ quota_buckets : "allocates"
    employees ||--o| households : "primary_resident"
    households ||--o{ household_members : "members"
    households ||--o{ household_pets : "pets"
    employees ||--o{ entitlement_history : "entitled"
    departments ||--o{ entitlement_history : "origin_quota_dept"
    users ||--o{ entitlement_history : "updated_by"
    households ||--o{ occupancy_history : "stays"
    housing_units ||--o{ occupancy_history : "hosts"
    entitlement_history ||--o{ occupancy_history : "backs"
    users |o--o{ occupancy_history : "handover_by"
    feature_snapshots ||--o{ lifestyle_clusters : "produces"
    lifestyle_clusters |o--o{ households : "assigned_cluster"
    users |o--o{ lifestyle_clusters : "reviewed_by"
    lifestyle_clusters ||--o{ cluster_compatibility_matrix : "cluster_a"
    lifestyle_clusters ||--o{ cluster_compatibility_matrix : "cluster_b"
    users ||--o{ cluster_compatibility_matrix : "approved_by"
    feature_snapshots ||--o{ allocation_runs : "input"
    users ||--o{ allocation_runs : "triggered_by"
    allocation_runs ||--o{ allocation_options : "yields_0_to_3"
    allocation_options |o--o{ allocation_proposals : "chosen_option"
    households ||--o{ allocation_proposals : "for_household"
    entitlement_history ||--o{ allocation_proposals : "under_entitlement"
    housing_units ||--o{ allocation_proposals : "for_unit"
    users ||--o{ allocation_proposals : "proposed_or_approved"
    allocation_proposals |o--o| occupancy_history : "creates_reservation"
```

### 1.3 ER เชิงละเอียด ส่วนที่ 2: แจ้งซ่อม LINE/LLM, ใบ JR, บำรุงรักษาตามรอบ และ Outbox/Audit (ER-02: 12 ตาราง + Bridge FKs)

```mermaid
erDiagram
    users {
        bigint user_id PK
        varchar role
        varchar technician_group
        varchar line_user_id UK
    }

    buildings {
        bigint building_id PK
        varchar building_code UK
    }

    housing_units {
        bigint unit_id PK
        bigint building_id FK
        varchar unit_code UK
        varchar maintenance_status
    }

    allocation_proposals {
        bigint proposal_id PK
        bigint target_unit_id FK
        varchar status
    }

    line_inbound_messages {
        varchar line_message_id PK "LINE webhook event msg id"
        varchar line_group_id
        varchar line_user_id
        bigint matched_user_id FK "nullable"
        text raw_text
        boolean is_repair_message "Filter out general chat"
        numeric filter_confidence
        timestamptz received_at
        timestamptz reply_sent_at "nullable"
    }

    llm_extraction_runs {
        bigint extraction_id PK
        varchar line_message_id FK "nullable"
        varchar model_id "e.g. qwen3-8b, gemini, gpt"
        varchar model_runtime "LOCAL_OLLAMA|API"
        varchar prompt_strategy "ZERO_SHOT|FEW_SHOT"
        varchar prompt_version
        text masked_text "PII stripped pre-call"
        jsonb raw_json_output "Immutable model output"
        varchar extracted_category "nullable"
        varchar extracted_location "nullable"
        varchar extracted_urgency "NORMAL|URGENT|DANGEROUS|NULL"
        text extracted_details "nullable"
        boolean schema_valid
        int latency_ms
        int input_tokens "nullable"
        int output_tokens "nullable"
        numeric estimated_cost_thb "nullable"
        varchar error_code "nullable"
        timestamptz created_at
    }

    repair_requests {
        bigint repair_id PK
        varchar ticket_code UK "e.g. REP-2026-0042"
        bigint unit_id FK
        bigint reporter_user_id FK "Bound via session or LINE"
        varchar work_origin "PRE_OCCUPANCY|LINE_BOT|WEB_FORM|PREVENTIVE_INSPECTION"
        bigint allocation_proposal_id FK "nullable F1"
        bigint source_inspection_id FK "nullable F3"
        bigint extraction_id FK "nullable AI06"
        boolean is_manual_fallback
        varchar category "ELECTRICAL|CIVIL|SERVICE|GAS|PLUMBING|OTHER"
        varchar assigned_tech_group "ELECTRICAL|CIVIL|SERVICE"
        bigint assigned_tech_user_id FK "nullable"
        varchar location_in_unit
        varchar urgency "DANGEROUS|URGENT|NORMAL"
        text details
        boolean user_edited_extraction
        varchar status "RECEIVED|IN_PROGRESS|ON_HOLD|COMPLETED"
        varchar workflow_stage "ESTIMATING|PENDING_JR_APPROVAL|REPAIRING|PENDING_RESIDENT_ACCEPTANCE|REWORK_REQUESTED|CLOSED"
        text hold_reason "Required when ON_HOLD"
        numeric estimated_cost_thb "nullable"
        numeric actual_cost_thb "nullable separate from est"
        int estimated_duration_days "nullable"
        date expected_handover_date "nullable"
        timestamptz actual_completed_at "nullable"
        varchar idempotency_key UK
        timestamptz created_at
    }

    repair_cost_items {
        bigint cost_item_id PK
        bigint repair_id FK
        varchar item_description
        varchar material_spec
        numeric quantity
        numeric estimated_unit_price "nullable"
        numeric actual_unit_price "nullable"
        bigint recorded_by FK
        timestamptz updated_at
    }

    jr_approvals {
        bigint jr_id PK
        varchar jr_number UK
        bigint repair_id FK
        bigint requested_by FK "TECHNICIAN or ADMIN"
        bigint submitted_by_admin_id FK "nullable"
        bigint approver_hr_head_id FK "nullable HR_HEAD"
        varchar trigger_reason "OVER_COST_THRESHOLD|TECHNICIAN_MANUAL_JR|PRE_OCCUPANCY_MAJOR"
        numeric threshold_snapshot_thb "Config pending SCG"
        numeric estimated_total_thb
        varchar status "PENDING_HR_APPROVAL|APPROVED|REJECTED|REVISION_REQUIRED"
        text decision_note
        timestamptz decided_at "nullable"
        timestamptz created_at
    }

    repair_status_history {
        bigint history_id PK
        bigint repair_id FK
        varchar from_status "nullable"
        varchar to_status
        varchar from_urgency "nullable"
        varchar to_urgency
        bigint changed_by FK
        text reason
        timestamptz changed_at
    }

    repair_acceptances {
        bigint acceptance_id PK
        bigint repair_id FK
        bigint resident_user_id FK
        varchar decision "ACCEPTED|REJECTED_REWORK"
        int star_rating "CHECK 1 to 5 nullable"
        text feedback_comment
        timestamptz submitted_at
    }

    inspection_plans {
        bigint plan_id PK
        bigint building_id FK "nullable"
        bigint unit_id FK "nullable"
        varchar title
        varchar equipment_type
        int interval_months "CHECK gte 1"
        varchar responsible_tech_group "ELECTRICAL|CIVIL|SERVICE"
        text pass_criteria_note
        boolean is_active
    }

    inspection_occurrences {
        bigint occurrence_id PK
        bigint plan_id FK
        date original_due_date
        date scheduled_due_date
        varchar status "SCHEDULED|DUE_SOON|OVERDUE|COMPLETED|RESCHEDULED"
        date completed_on "Actual completion date"
        bigint completed_by FK "nullable TECHNICIAN"
        varchar result "PASS|DEFECT_FOUND|NULL"
        numeric material_cost_thb "nullable"
        text finding_note
        text reschedule_reason "Required if RESCHEDULED"
        bigint spawned_repair_id FK "nullable"
        bigint next_occurrence_id FK "nullable self-ref"
        varchar close_idempotency_key UK "nullable"
    }

    notification_outbox {
        bigint outbox_id PK
        varchar idempotency_key UK "e.g. dangerous:id, daily:date"
        varchar event_type "HAZARDOUS_ALERT|DAILY_DIGEST|TECH_DISPATCH|PM_DUE_REMINDER|JR_NOTIFICATION|ALLOCATION_DECISION"
        varchar channel "EMAIL|LINE_REPLY"
        varchar recipient_address
        jsonb payload_json
        varchar status "PENDING|PROCESSING|SENT|FAILED|AMBIGUOUS"
        int attempt_count "CHECK 0 to 3 max 2 retries"
        timestamptz scheduled_at
        timestamptz sent_at "nullable"
        text last_error "nullable"
    }

    notification_delivery_attempts {
        bigint attempt_id PK
        bigint outbox_id FK
        int attempt_no "1 to 3"
        timestamptz attempted_at
        varchar provider_message_id "nullable"
        varchar status "SUCCESS|TRANSIENT_ERROR|PERMANENT_ERROR"
        text error_detail "nullable"
    }

    audit_events {
        bigint audit_id PK
        varchar request_id
        bigint actor_user_id FK "nullable"
        varchar actor_role
        varchar resource_type
        varchar resource_id
        varchar action
        jsonb diff_summary_json "PII scrubbed"
        timestamptz created_at
    }

    users |o--o{ line_inbound_messages : "matched_user"
    line_inbound_messages |o--o{ llm_extraction_runs : "source_msg"
    llm_extraction_runs |o--o| repair_requests : "original_extraction"
    housing_units ||--o{ repair_requests : "unit_repairs"
    users ||--o{ repair_requests : "reporter_or_tech"
    allocation_proposals |o--o{ repair_requests : "pre_occupancy"
    repair_requests ||--o{ repair_cost_items : "cost_lines"
    users ||--o{ repair_cost_items : "recorded_by"
    repair_requests ||--o{ jr_approvals : "jr_records"
    users ||--o{ jr_approvals : "actors"
    repair_requests ||--o{ repair_status_history : "status_audit"
    users ||--o{ repair_status_history : "changed_by"
    repair_requests ||--o{ repair_acceptances : "acceptances"
    users ||--o{ repair_acceptances : "resident"
    buildings |o--o{ inspection_plans : "building_plans"
    housing_units |o--o{ inspection_plans : "unit_plans"
    inspection_plans ||--o{ inspection_occurrences : "cycles"
    users |o--o{ inspection_occurrences : "completed_by"
    inspection_occurrences |o--o| repair_requests : "spawns_repair"
    inspection_occurrences |o--o| inspection_occurrences : "next_cycle"
    notification_outbox ||--o{ notification_delivery_attempts : "delivery_logs"
    users |o--o{ audit_events : "actor"
```

### 1.4 กฎความถูกต้องระดับฐานข้อมูลและ Concurrency Invariants (PostgreSQL)
1. **ป้องกันการพักซ้อนทับของครัวเรือน (`occupancy_history`):** ใช้ช่วงเวลาแบบ half-open `[start, end)` ร่วมกับ `btree_gist` exclusion constraint:
   `EXCLUDE USING gist (household_id WITH =, stay_range WITH &&) WHERE (status <> 'ENDED')` *(ไม่ใส่ exclusion แบบเหมาบน `unit_id` เพราะหอพักอาจแชร์ความจุหลายครัวเรือนตามนโยบาย SCG จึงตรวจความจุรวมใน Transaction แทน)*
2. **ป้องกันหน่วยข้างเคียงซ้ำและ Self-loop (`unit_adjacencies`):** `CHECK (unit_a_id < unit_b_id)` และ `PRIMARY KEY (unit_a_id, unit_b_id)`
3. **แยกระดับสถานะการพักกับสถานะงานซ่อม (`housing_units`):** เก็บ `occupancy_status` แยกจาก `maintenance_status` เสมอ เพื่อให้ห้องที่มีผู้พักสามารถเปิดงานซ่อมได้โดยไม่กลายเป็นห้องว่าง
4. **ป้องกัน Race Condition ตอนผู้บริหารอนุมัติจัดสรร:** ล็อกแถวตามลำดับรหัสแน่นอน (`quota_buckets` → `housing_units` → `households`) ใน Transaction เดียว ตรวจ `idempotency_key`, ตรวจ `data_fingerprint`, ตรวจ Hard Constraints ซ้ำทั้งหมดก่อน `COMMIT`
5. **แยกผลดิบของ LLM จากผลที่คนแก้ (`llm_extraction_runs` vs `repair_requests`):** ห้าม `UPDATE` ทับ `llm_extraction_runs.raw_json_output` เพื่อให้คำนวณความแม่นยำและ Dangerous-case Recall ของแต่ละโมเดลได้ตรงจริง
6. **ป้องกันปิดรอบตรวจซ้ำและส่งแจ้งเตือนซ้ำ (`inspection_occurrences`, `notification_outbox`):** ใช้ `UNIQUE(close_idempotency_key)` และ `UNIQUE(idempotency_key)` พร้อมจำกัด `attempt_count <= 3` (ส่งครั้งแรก 1 ครั้ง + ลองใหม่ไม่เกิน 2 ครั้ง ตามข้อเสนอ 6.6(4))

---

## 2. Class Diagrams (ครบทั้ง 2 ระดับ: Domain Analysis & System Design)

### 2.1 ระดับที่ 1 — Domain / Analysis Class Diagram (สำหรับเอกสารบทที่ 3 และส่งอาจารย์)

แสดงโครงสร้างคลาสเชิงโดเมน ความสัมพันธ์ Multiplicity และเมธอดกฎธุรกิจหลักที่แมป 1:1 กับ ER Diagram

#### CLS-01A: โดเมนผู้ใช้งาน โครงสร้างที่พัก ครัวเรือน โควตา และการจัดสรร AI

```mermaid
classDiagram
    class Department {
        <<entity>>
        +int department_id
        +str code
        +str name
    }

    class Employee {
        <<entity>>
        +int employee_id
        +str employee_code
        +str full_name
        +str gender
        +str work_shift
        +int current_department_id
    }

    class User {
        <<entity>>
        +int user_id
        +str username
        +str role
        +str technician_group
        +str email
        +str line_user_id
        +has_role(allowed_roles) bool
        +can_access_tech_group(group) bool
    }

    class Building {
        <<entity>>
        +int building_id
        +str building_code
        +str zone_code
        +str building_type
    }

    class HousingUnit {
        <<entity>>
        +int unit_id
        +str unit_code
        +str unit_type
        +str house_model_code
        +int approved_capacity
        +int distance_to_work_m
        +bool pets_allowed
        +int max_pets_allowed
        +str occupancy_status
        +str maintenance_status
        +bool is_allocatable
        +check_capacity(total_occupants) bool
        +check_pet_policy(total_pets) bool
        +is_available_for_allocation() bool
    }

    class UnitAdjacency {
        <<entity>>
        +int unit_a_id
        +int unit_b_id
        +str relation_type
        +float adjacency_weight
    }

    class QuotaBucket {
        <<entity>>
        +int quota_bucket_id
        +str unit_type
        +str house_model_code
        +str counting_unit
        +int planned_quota
        +remaining_quota(actual_used) int
    }

    class Household {
        <<entity>>
        +int household_id
        +str shift_type
        +int quiet_preference_score
        +bool has_young_children
        +int lifestyle_cluster_id
        +count_effective_members(as_of_date) int
        +count_active_pets(as_of_date) int
    }

    class HouseholdMember {
        <<entity>>
        +int member_id
        +str full_name
        +str relation_type
        +bool is_young_child
        +bool is_temporary_visitor
        +counts_toward_capacity() bool
    }

    class HouseholdPet {
        <<entity>>
        +int pet_id
        +str pet_type
        +int pet_count
    }

    class EntitlementRecord {
        <<entity>>
        +int entitlement_id
        +int origin_department_id
        +str approved_unit_type
        +str approved_house_model_code
        +str committee_resolution_ref
        +is_valid_on(ref_date) bool
    }

    class OccupancyRecord {
        <<entity>>
        +int occupancy_id
        +date start_date
        +date end_date
        +str status
        +datetime handover_confirmed_at
        +overlaps(other_range) bool
        +activate_on_handover(actor_id, ts) void
        +close_stay(exit_date, exit_type) void
    }

    class FeatureSnapshot {
        <<entity>>
        +int snapshot_id
        +str schema_version
        +str transformer_version
        +int row_count
        +bool is_synthetic
        +int random_seed
    }

    class LifestyleCluster {
        <<entity>>
        +int cluster_id
        +int k_value
        +str cluster_code
        +str neutral_label
        +float silhouette_score
        +float stability_ari
    }

    class ClusterCompatibility {
        <<entity>>
        +int cluster_a_id
        +int cluster_b_id
        +int compatibility_score
        +str rationale
        +is_symmetric(other) bool
    }

    class AllocationRun {
        <<entity>>
        +int run_id
        +str data_fingerprint
        +str solver_status
        +int solve_duration_ms
        +is_stale(current_fingerprint) bool
    }

    class AllocationOption {
        <<entity>>
        +int option_id
        +int option_rank
        +str strategy_label
        +float objective_value
        +float fairness_gap_score
        +dict explanations_json
    }

    class AllocationProposal {
        <<entity>>
        +int proposal_id
        +bool is_special_model
        +str special_model_reason
        +str status
        +str idempotency_key
        +approve_by_executive(exec_id, note) void
        +reject_by_executive(exec_id, note) void
        +mark_handed_over() void
    }

    Department "1" --> "0..*" Employee : current_dept
    Employee "1" -- "0..1" User : account
    Building "1" *-- "1..*" HousingUnit : contains
    HousingUnit "1" -- "0..*" UnitAdjacency : neighbors
    Department "1" *-- "0..*" QuotaBucket : quotas
    Employee "1" -- "0..1" Household : heads
    Household "1" *-- "0..*" HouseholdMember : members
    Household "1" *-- "0..*" HouseholdPet : pets
    Employee "1" *-- "0..*" EntitlementRecord : rights
    Department "1" --> "0..*" EntitlementRecord : origin_dept
    Household "1" -- "0..*" OccupancyRecord : stay_history
    HousingUnit "1" -- "0..*" OccupancyRecord : occupancy_logs
    EntitlementRecord "1" --> "0..*" OccupancyRecord : authorizes
    FeatureSnapshot "1" *-- "0..*" LifestyleCluster : generates
    LifestyleCluster "1" -- "0..*" ClusterCompatibility : pairs_with
    LifestyleCluster "0..1" <-- "0..*" Household : classified_as
    FeatureSnapshot "1" --> "0..*" AllocationRun : snapshot_input
    AllocationRun "1" *-- "0..3" AllocationOption : recommends
    AllocationOption "0..1" <-- "0..*" AllocationProposal : chosen_for
    Household "1" <-- "0..*" AllocationProposal : target_household
    HousingUnit "1" <-- "0..*" AllocationProposal : target_unit
    AllocationProposal "0..1" -- "0..1" OccupancyRecord : reserves
```

#### CLS-01B: โดเมนแจ้งซ่อม LINE/LLM, ใบ JR, บำรุงรักษาตามรอบ และการแจ้งเตือน Outbox

```mermaid
classDiagram
    class LineInboundMessage {
        <<entity>>
        +str line_message_id
        +str line_group_id
        +str line_user_id
        +str raw_text
        +bool is_repair_message
        +float filter_confidence
    }

    class LlmExtractionRun {
        <<entity>>
        +int extraction_id
        +str model_id
        +str model_runtime
        +str prompt_strategy
        +str prompt_version
        +str masked_text
        +dict raw_json_output
        +bool schema_valid
        +int latency_ms
        +Decimal estimated_cost_thb
    }

    class RepairRequest {
        <<entity>>
        +int repair_id
        +str ticket_code
        +int unit_id
        +str work_origin
        +str category
        +str assigned_tech_group
        +str location_in_unit
        +str urgency
        +str status
        +str workflow_stage
        +str hold_reason
        +Decimal estimated_cost_thb
        +Decimal actual_cost_thb
        +date expected_handover_date
        +bool is_manual_fallback
        +route_tech_group() str
        +requires_jr_approval(threshold_thb) bool
        +transition_status(next_status, actor_id, reason) void
        +is_hazardous() bool
    }

    class RepairCostItem {
        <<entity>>
        +int cost_item_id
        +str item_description
        +str material_spec
        +Decimal quantity
        +Decimal estimated_unit_price
        +Decimal actual_unit_price
        +line_estimated_total() Decimal
        +line_actual_total() Decimal
    }

    class JrApproval {
        <<entity>>
        +int jr_id
        +str jr_number
        +str trigger_reason
        +Decimal threshold_snapshot_thb
        +Decimal estimated_total_thb
        +str status
        +approve_by_hr_head(hr_head_id, note) void
        +reject_by_hr_head(hr_head_id, note) void
    }

    class RepairStatusHistory {
        <<entity>>
        +int history_id
        +str from_status
        +str to_status
        +str from_urgency
        +str to_urgency
        +int changed_by
        +str reason
        +datetime changed_at
    }

    class RepairAcceptance {
        <<entity>>
        +int acceptance_id
        +str decision
        +int star_rating
        +str feedback_comment
        +datetime submitted_at
        +validate_rating() bool
    }

    class InspectionPlan {
        <<entity>>
        +int plan_id
        +str title
        +str equipment_type
        +int interval_months
        +str responsible_tech_group
        +bool is_active
    }

    class InspectionOccurrence {
        <<entity>>
        +int occurrence_id
        +date original_due_date
        +date scheduled_due_date
        +str status
        +date completed_on
        +str result
        +str reschedule_reason
        +str close_idempotency_key
        +calculate_next_due_date(completed_on, interval_months) date
        +reschedule(new_date, reason, actor_id) void
    }

    class NotificationOutbox {
        <<entity>>
        +int outbox_id
        +str idempotency_key
        +str event_type
        +str channel
        +str recipient_address
        +str status
        +int attempt_count
        +can_retry() bool
        +mark_sent(ts) void
        +mark_failed(err) void
    }

    class NotificationDeliveryAttempt {
        <<entity>>
        +int attempt_id
        +int attempt_no
        +str status
        +str provider_message_id
        +str error_detail
    }

    class AuditEvent {
        <<entity>>
        +int audit_id
        +str request_id
        +int actor_user_id
        +str resource_type
        +str resource_id
        +str action
        +dict diff_summary_json
    }

    LineInboundMessage "0..1" --> "0..*" LlmExtractionRun : parsed_by
    LlmExtractionRun "0..1" --> "0..1" RepairRequest : seeds
    RepairRequest "1" *-- "0..*" RepairCostItem : itemizes
    RepairRequest "1" *-- "0..*" JrApproval : requires_jr
    RepairRequest "1" *-- "1..*" RepairStatusHistory : audit_trail
    RepairRequest "1" *-- "0..*" RepairAcceptance : resident_signoff
    InspectionPlan "1" *-- "0..*" InspectionOccurrence : schedules
    InspectionOccurrence "0..1" --> "0..1" RepairRequest : spawns_on_defect
    InspectionOccurrence "0..1" --> "0..1" InspectionOccurrence : next_cycle
    NotificationOutbox "1" *-- "0..3" NotificationDeliveryAttempt : attempts
    RepairRequest ..> NotificationOutbox : triggers_alert
    InspectionOccurrence ..> NotificationOutbox : triggers_reminder
    JrApproval ..> AuditEvent : logged_in
```

---

### 2.2 ระดับที่ 2 — System Design / Implementation Class Diagram (สำหรับพัฒนาจริงตาม Tech Stack)

แบ่งสถาปัตยกรรมเป็น 5 ชั้นชัดเจนตามข้อเสนอหัวข้อ 9 (Next.js Frontend → FastAPI API/Webhook Layer → Application Service Layer → AI & Policy Engine Layer → UnitOfWork/Repository & Background Workers) เพื่อให้ทีม 3 คนแบ่งงานตามรหัสฟังก์ชัน (`SW01–SW07`, `AI01–AI06`, `IN01–IN03`) ได้โดยไม่ชนกัน

```mermaid
classDiagram
    %% ===== LAYER 1: API & WEBHOOK BOUNDARY (FastAPI) =====
    class AuthGuardMiddleware {
        <<middleware>>
        +verify_jwt(token) UserContext
        +require_role(actor, allowed_roles) void
        +assert_unit_ownership(actor, unit_id) void
        +assert_tech_group_scope(actor, tech_group) void
    }

    class AllocationRouter {
        <<router>>
        +create_allocation_run(req, actor) AllocationRunResponse
        +submit_proposal(req, actor) ProposalResponse
        +decide_proposal(proposal_id, req, idempotency_key, actor) ProposalResponse
        +get_my_pre_occupancy_status(actor) PreOccupancyStatusResponse
        +confirm_handover(proposal_id, req, actor) HandoverResponse
    }

    class LineWebhookRouter {
        <<router>>
        +receive_webhook(raw_body, x_line_signature) Http200
    }

    class RepairRouter {
        <<router>>
        +extract_preview(req, actor) ExtractionPreviewResponse
        +create_repair(req, idempotency_key, actor) RepairResponse
        +create_pre_occupancy_survey(proposal_id, req, actor) RepairResponse
        +assess_and_accept_job(repair_id, req, actor) RepairResponse
        +submit_jr(repair_id, req, actor) JrResponse
        +decide_jr(jr_id, req, actor) JrResponse
        +complete_repair_work(repair_id, req, actor) RepairResponse
        +submit_resident_acceptance(repair_id, req, actor) AcceptanceResponse
    }

    class PreventiveRouter {
        <<router>>
        +create_plan(req, actor) PlanResponse
        +complete_occurrence(occ_id, req, idempotency_key, actor) OccurrenceResponse
        +reschedule_occurrence(occ_id, req, actor) OccurrenceResponse
    }

    class MapReportRouter {
        <<router>>
        +upsert_household_profile(household_id, req, actor) HouseholdResponse
        +get_zone_map_and_heatmap(filters, actor) MapHeatmapResponse
        +get_quota_plan_vs_actual(filters, actor) QuotaReportResponse
        +get_repair_cost_report(filters, actor) CostReportResponse
    }

    %% ===== LAYER 2: APPLICATION SERVICES =====
    class AllocationService {
        <<service>>
        +run_recommendation(household_ids, unit_ids, allow_special_model, actor) AllocationRun
        +submit_proposal(req, actor) AllocationProposal
        +decide_proposal(proposal_id, decision, idempotency_key, actor) AllocationProposal
        +confirm_handover(proposal_id, handover_date, actor) OccupancyRecord
    }

    class MaintenanceTriageService {
        <<service>>
        +handle_line_message(event) LineInboundMessage
        +extract_repair_draft(raw_text, actor) LlmExtractionRun
        +create_repair_from_extraction(req, idempotency_key, actor) RepairRequest
        +create_manual_fallback_repair(req, idempotency_key, actor) RepairRequest
        +record_pre_occupancy_survey(proposal_id, items, expected_date, actor) RepairRequest
        +assess_repair(repair_id, estimate, actor) RepairRequest
        +create_jr_request(repair_id, trigger_reason, actor) JrApproval
        +forward_jr_to_hr_head(jr_id, actor) JrApproval
        +decide_jr(jr_id, decision, note, actor) JrApproval
        +mark_ready_for_acceptance(repair_id, actual_items, actor) RepairRequest
        +record_resident_acceptance(repair_id, decision, stars, comment, actor) RepairAcceptance
        +spawn_from_inspection(occurrence, actor) RepairRequest
    }

    class PreventiveMaintenanceService {
        <<service>>
        +create_plan(req, actor) InspectionPlan
        +complete_inspection(occ_id, result, completed_on, idempotency_key, actor) InspectionOccurrence
        +reschedule_inspection(occ_id, new_date, reason, actor) InspectionOccurrence
    }

    class HouseholdRegistryService {
        <<service>>
        +update_household_profile(household_id, members, pets, shift, actor) Household
        +query_map_and_heatmap(filters, actor) MapHeatmapDTO
        +compute_quota_plan_vs_actual(ref_date, filters) list
        +compute_repair_cost_summary(filters, actor) list
    }

    class NotificationOutboxService {
        <<service>>
        +enqueue(event_type, channel, recipient, payload, idempotency_key) NotificationOutbox
    }

    %% ===== LAYER 3: AI & POLICY ENGINES =====
    class HouseholdFeaturePipeline {
        <<engine_AI01>>
        +build_snapshot(households, is_synthetic, seed) FeatureSnapshot
        +transform_features(raw_df) ndarray
    }

    class ClusteringEngine {
        <<engine_AI02_03>>
        +fit_kmeans(snapshot, k_range, seeds) list
        +evaluate_silhouette_and_ari(X, labels, seed_runs) dict
        +assign_clusters(snapshot) dict
    }

    class MultiObjectiveAllocationSolver {
        <<engine_AI04_05>>
        +solve_cpsat(state, clusters, compat_matrix, weights, time_limit_sec) AllocationRun
        +compute_fairness_gap(assignments, grouping_dim) dict
        +generate_structured_explanations(option, state) dict
    }

    class HardConstraintValidator {
        <<policy>>
        +validate_option(option, state) ValidationResult
        +revalidate_latest_in_tx(proposal, locked_state) ValidationResult
        +validate_household_unit_rules(household, unit) ValidationResult
    }

    class PiiMasker {
        <<policy>>
        +mask_text(raw_text) str
    }

    class LineBotFilterAdapter {
        <<adapter>>
        +verify_signature(raw_body, signature) bool
        +classify_is_repair(raw_text) tuple
        +send_group_reply(reply_token, message_text) void
    }

    class ILlmProvider {
        <<interface>>
        +extract_repair_fields(masked_text, strategy, prompt_version) LlmRawResult
    }

    class LocalOllamaLlmAdapter {
        <<adapter_AI06>>
        +extract_repair_fields(masked_text, strategy, prompt_version) LlmRawResult
    }

    class CloudApiLlmAdapter {
        <<adapter_AI06>>
        +extract_repair_fields(masked_text, strategy, prompt_version) LlmRawResult
    }

    class PydanticRepairSchemaValidator {
        <<policy_AI06>>
        +validate_json(raw_json) ExtractedRepairDTO
    }

    %% ===== LAYER 4: DATA ACCESS & WORKERS =====
    class UnitOfWork {
        <<transaction>>
        +begin_locked_tx(quota_ids, unit_ids, household_ids) void
        +commit() void
        +rollback() void
    }

    class HousingRepository {
        <<repository>>
        +get_allocatable_snapshot() AllocatableState
        +get_units_with_adjacencies(filters) list
        +get_quota_buckets(ref_date) list
        +update_unit_statuses(unit_id, occ_status, maint_status) void
    }

    class HouseholdRepository {
        <<repository>>
        +find_active_unit_by_line_user(line_user_id) tuple
        +save_household_members_and_pets(household) void
        +list_zone_demographics(filters) list
    }

    class AllocationRepository {
        <<repository>>
        +save_run_and_options(run, options) void
        +create_proposal(proposal) AllocationProposal
        +find_by_idempotency_key(key) AllocationProposal
        +reserve_occupancy_and_approve(proposal) OccupancyRecord
    }

    class RepairRepository {
        <<repository>>
        +upsert_line_message(msg) tuple
        +save_extraction_run(run) LlmExtractionRun
        +save_repair_and_history(repair, history) RepairRequest
        +save_cost_items(repair_id, items) void
        +save_jr_approval(jr) JrApproval
        +save_acceptance(acceptance) RepairAcceptance
        +aggregate_heatmap_and_costs(filters) list
        +find_stale_open_repairs(stale_days) list
    }

    class InspectionRepository {
        <<repository>>
        +find_by_close_idempotency_key(key) InspectionOccurrence
        +complete_and_create_next(occ, next_occ) InspectionOccurrence
        +find_due_soon_and_overdue(local_date) list
    }

    class OutboxRepository {
        <<repository>>
        +insert_idempotent(outbox_event) NotificationOutbox
        +claim_pending_batch(limit) list
        +record_delivery_attempt(attempt) void
    }

    class AuditRepository {
        <<repository>>
        +record(event) void
    }

    class PreventiveAndDigestScheduler {
        <<worker_SW06_07>>
        +run_daily_job(local_date) void
    }

    class OutboxDeliveryWorker {
        <<worker_SW07>>
        +process_pending_batch() void
    }

    class SmtpEmailClient {
        <<adapter>>
        +send_email(recipient, subject, body, idempotency_key) str
    }

    %% ===== WIRING =====
    AllocationRouter --> AuthGuardMiddleware
    AllocationRouter --> AllocationService
    LineWebhookRouter --> LineBotFilterAdapter
    LineWebhookRouter --> MaintenanceTriageService
    RepairRouter --> AuthGuardMiddleware
    RepairRouter --> MaintenanceTriageService
    PreventiveRouter --> AuthGuardMiddleware
    PreventiveRouter --> PreventiveMaintenanceService
    MapReportRouter --> AuthGuardMiddleware
    MapReportRouter --> HouseholdRegistryService

    AllocationService --> HouseholdFeaturePipeline
    AllocationService --> ClusteringEngine
    AllocationService --> MultiObjectiveAllocationSolver
    AllocationService --> HardConstraintValidator
    AllocationService --> UnitOfWork
    AllocationService --> HousingRepository
    AllocationService --> AllocationRepository
    AllocationService --> NotificationOutboxService
    AllocationService --> AuditRepository

    MaintenanceTriageService --> LineBotFilterAdapter
    MaintenanceTriageService --> PiiMasker
    MaintenanceTriageService --> ILlmProvider
    MaintenanceTriageService --> PydanticRepairSchemaValidator
    MaintenanceTriageService --> UnitOfWork
    MaintenanceTriageService --> HouseholdRepository
    MaintenanceTriageService --> RepairRepository
    MaintenanceTriageService --> HousingRepository
    MaintenanceTriageService --> NotificationOutboxService
    MaintenanceTriageService --> AuditRepository

    ILlmProvider <|.. LocalOllamaLlmAdapter
    ILlmProvider <|.. CloudApiLlmAdapter

    PreventiveMaintenanceService --> InspectionRepository
    PreventiveMaintenanceService --> MaintenanceTriageService
    PreventiveMaintenanceService --> UnitOfWork
    PreventiveMaintenanceService --> AuditRepository

    HouseholdRegistryService --> HardConstraintValidator
    HouseholdRegistryService --> HousingRepository
    HouseholdRegistryService --> HouseholdRepository
    HouseholdRegistryService --> RepairRepository
    HouseholdRegistryService --> AuditRepository

    NotificationOutboxService --> OutboxRepository
    PreventiveAndDigestScheduler --> InspectionRepository
    PreventiveAndDigestScheduler --> RepairRepository
    PreventiveAndDigestScheduler --> NotificationOutboxService
    OutboxDeliveryWorker --> OutboxRepository
    OutboxDeliveryWorker --> SmtpEmailClient
    OutboxDeliveryWorker --> LineBotFilterAdapter
```

---

## 3. Sequence Diagrams ของฟีเจอร์หลักทั้งระบบ (SEQ-01 ถึง SEQ-06)

ทุกเส้นเรียกใน Sequence Diagram ใช้ชื่อคลาสและเมธอดจาก **Section 2.2** และอ่าน/เขียนตารางตาม **Section 1** อย่างเคร่งครัด พร้อมระบุจุดตรวจสอบสิทธิ์ (RBAC), การกันชนกัน (Concurrency/Idempotency), และทางเลือกเมื่อระบบภายนอกขัดข้อง (Fallback)

### 3.1 SEQ-01 (F1-A): ก่อนเข้าพัก — การแนะนำจัดสรรด้วย AI (K-Means + CP-SAT) และการอนุมัติห้อง / โมเดลพิเศษโดยผู้บริหาร

> **จุดเริ่มต้น:** หัวหน้างานและที่ประชุมอนุมัติสิทธิ์เข้าพักนอกระบบแล้ว (ไม่เปิดหน้าพนักงานยื่นขอเข้าพักเองในระบบ) แอดมินนำรหัสอ้างอิงมติมาตรวจสอบโควตา `Plan vs Actual` และเริ่มกระบวนการแนะนำจัดสรร

```mermaid
sequenceDiagram
    autonumber
    actor Admin as แอดมิน (HR)
    actor Exec as ผู้บริหาร (EXECUTIVE)
    participant API as AllocationRouter
    participant Guard as AuthGuardMiddleware
    participant Svc as AllocationService
    participant AI as ClusteringEngine & CP-SAT Solver
    participant Val as HardConstraintValidator
    participant UoW as UnitOfWork & Repos (PostgreSQL)
    participant Outbox as NotificationOutboxService

    Note over Admin: ที่ประชุมอนุมัติสิทธิ์นอกระบบแล้ว (entitlement_history)
    Admin->>+API: POST /allocation-runs (household_ids, allow_special_model)
    API->>Guard: require_role(Admin, [ADMIN])
    API->>+Svc: run_recommendation(household_ids, unit_ids, allow_special_model)
    Svc->>UoW: HousingRepository.get_allocatable_snapshot()
    UoW-->>Svc: units, adjacencies, quota_buckets, active_occupancies, data_fingerprint

    Svc->>+AI: HouseholdFeaturePipeline.build_snapshot() -> ClusteringEngine.assign_clusters()
    AI->>AI: MultiObjectiveAllocationSolver.solve_cpsat(hard_constraints, weights, time_limit)
    AI-->>-Svc: AllocationRun (status, up to 3 AllocationOptions, fairness_gap, explanations)

    alt solver_status IN (OPTIMAL, FEASIBLE)
        loop ทุกทางเลือก (สูงสุด 3 ทาง)
            Svc->>Val: validate_option(option, snapshot)
            Val-->>Svc: ValidationResult (0 violations)
        end
        Svc->>UoW: AllocationRepository.save_run_and_options(run, options)
        Svc-->>API: 200 OK (options[1..3] + fairness + explanations)
    else solver_status == INFEASIBLE หรือ UNKNOWN
        Svc->>UoW: AllocationRepository.save_run_and_options(run, [])
        Svc-->>API: 200 OK (infeasibility_reasons เพื่อให้พิจารณาโมเดลพิเศษหรือปรับเงื่อนไข)
    end
    deactivate Svc
    API-->>-Admin: แสดงผลแนะนำบนเว็บและแผนผัง

    Note over Admin: แอดมินเลือกทางเลือก (หรือเสนอโมเดลพิเศษข้ามโควตาพร้อมเหตุผล)
    Admin->>+API: POST /allocation-proposals (target_unit_id, source_option_id, is_special_model, reason)
    API->>Guard: require_role(Admin, [ADMIN])
    API->>+Svc: submit_proposal(req, Admin)
    Svc->>UoW: AllocationRepository.create_proposal(status=PENDING_EXEC_APPROVAL)
    Svc->>Outbox: enqueue(ALLOCATION_DECISION, recipient=Exec)
    Svc-->>-API: 201 Created (proposal_id)
    API-->>-Admin: ส่งเรื่องให้ผู้บริหารอนุมัติแล้ว

    Exec->>+API: POST /allocation-proposals/{id}/decision (APPROVED, idempotency_key)
    API->>Guard: require_role(Exec, [EXECUTIVE])
    API->>+Svc: decide_proposal(proposal_id, APPROVED, idempotency_key, Exec)
    Svc->>UoW: AllocationRepository.find_by_idempotency_key(idempotency_key)

    alt พบ idempotency_key เดิมที่สำเร็จแล้ว
        UoW-->>Svc: existing_proposal
        Svc-->>API: 200 OK (คืนผลเดิม กันบันทึกซ้ำ)
    else คำขอใหม่ — เริ่ม Locked Transaction
        Svc->>+UoW: begin_locked_tx(quota_bucket_ids, unit_ids, household_ids)
        Svc->>Val: revalidate_latest_in_tx(proposal, locked_state)
        alt ข้อมูลเปลี่ยนหรือละเมิดข้อจำกัด (Stale/Race Conflict)
            Val-->>Svc: Conflict (ห้องไม่ว่าง หรือโควตาไม่พอ)
            Svc->>UoW: rollback()
            Svc-->>API: 409 Conflict (ระบุสาเหตุและให้คำนวณใหม่)
        else ผ่านข้อจำกัดล่าสุดครบ (หรือได้รับอนุมัติโมเดลพิเศษ)
            Val-->>Svc: Valid
            Svc->>UoW: reserve_occupancy_and_approve(occupancy_status=RESERVED, stay=RESERVED_PRE_HANDOVER)
            Svc->>UoW: AuditRepository.record(ALLOCATION_APPROVED)
            Svc->>Outbox: enqueue(TECH_DISPATCH / Pre-Occupancy Survey)
            Svc->>UoW: commit()
            Svc-->>API: 200 OK (อนุมัติห้องสำเร็จ รอซ่อมใหญ่ก่อนเข้าพัก)
        end
        deactivate UoW
    end
    deactivate Svc
    API-->>-Exec: แสดงผลอนุมัติและอัปเดตผังบ้านพัก
```

---

### 3.2 SEQ-02 (F1-B): ก่อนเข้าพัก — การซ่อมใหญ่ก่อนเข้าพัก, ใบ JR (หัวหน้า HR อนุมัติ) และการส่งมอบเข้าอยู่

```mermaid
sequenceDiagram
    autonumber
    actor Tech as ช่างเฉพาะกลุ่ม (TECHNICIAN)
    actor Admin as แอดมิน (HR)
    actor HRHead as หัวหน้า HR (HR_HEAD)
    actor Res as พนักงานผู้พัก (RESIDENT)
    participant API as RepairRouter & AllocationRouter
    participant Guard as AuthGuardMiddleware
    participant MaintSvc as MaintenanceTriageService
    participant AllocSvc as AllocationService
    participant UoW as UnitOfWork & Repos (PostgreSQL)
    participant Outbox as NotificationOutboxService

    Tech->>+API: POST /allocation-proposals/{id}/pre-occupancy-survey (items, est_cost, duration, expected_handover_date)
    API->>Guard: require_role(Tech, [TECHNICIAN, ADMIN])
    API->>+MaintSvc: record_pre_occupancy_survey(proposal_id, items, expected_date)
    MaintSvc->>UoW: save repair_requests (work_origin=PRE_OCCUPANCY, workflow_stage=ESTIMATING) + repair_cost_items
    MaintSvc->>UoW: HousingRepository.update_unit_statuses(maintenance_status=PRE_OCCUPANCY_REPAIR)
    MaintSvc->>MaintSvc: RepairRequest.requires_jr_approval(JR_COST_THRESHOLD_THB)

    alt ราคาประเมินเกินเกณฑ์ X บาท หรือช่างกดยื่นใบ JR
        MaintSvc->>UoW: save jr_approvals (status=PENDING_HR_APPROVAL) + repair status=ON_HOLD
        MaintSvc->>Outbox: enqueue(JR_NOTIFICATION, recipient=HRHead)
        MaintSvc-->>API: 201 Created (รออนุมัติใบ JR)
    else ไม่เกินเกณฑ์ (ไม่ต้องออกใบ JR)
        MaintSvc->>UoW: update repair status=IN_PROGRESS, workflow_stage=REPAIRING
        MaintSvc-->>API: 201 Created (เริ่มซ่อมได้เลย)
    end
    deactivate MaintSvc
    API-->>-Tech: แสดงผลประเมิน (รออนุมัติใบ JR หรือเริ่มซ่อมทันที)

    opt กรณีมีการออกใบ JR (ราคาเกินเกณฑ์ X บาท หรือช่างกดยื่น)
        HRHead->>+API: POST /jr-approvals/{jr_id}/decision (APPROVED หรือ REVISION_REQUIRED)
        API->>Guard: require_role(HRHead, [HR_HEAD])
        API->>+MaintSvc: decide_jr(jr_id, decision, note, HRHead)
        alt หัวหน้า HR อนุมัติใบ JR
            MaintSvc->>UoW: update jr_approvals=APPROVED, repair status=IN_PROGRESS, stage=REPAIRING + audit_events
        else ไม่อนุมัติ / ขอทบทวน
            MaintSvc->>UoW: update jr_approvals=REVISION_REQUIRED, repair stage=ESTIMATING + audit_events
            Note over Tech,Admin: กลับไปปรับรายการ/ราคาประเมินแล้วส่งใหม่
        end
        MaintSvc-->>-API: 200 OK
        API-->>-HRHead: บันทึกผลอนุมัติใบ JR
    end

    par พนักงานติดตามความพร้อมก่อนเข้าอยู่
        Res->>+API: GET /my-housing/pre-occupancy-status
        API->>Guard: assert_unit_ownership(Res, unit_id)
        API-->>-Res: แสดงสถานะ (ประเมินราคา/รออนุมัติ/กำลังซ่อม) และ expected_handover_date
    and ช่างซ่อมและบันทึกค่าใช้จ่ายจริง
        Tech->>+API: PATCH /repair-requests/{id}/complete-work (actual_cost_items, actual_completed_at)
        API->>Guard: assert_tech_group_scope(Tech, assigned_tech_group)
        API->>+MaintSvc: mark_ready_for_acceptance(repair_id, actual_items, Tech)
        MaintSvc->>UoW: update repair_cost_items.actual_unit_price + repair.actual_cost_thb + status=COMPLETED
        MaintSvc-->>-API: 200 OK
        API-->>-Tech: ซ่อมใหญ่เสร็จสิ้น รอแอดมินส่งมอบ
    end

    Admin->>+API: POST /allocation-proposals/{id}/handover (handover_date)
    API->>Guard: require_role(Admin, [ADMIN])
    API->>+AllocSvc: confirm_handover(proposal_id, handover_date, Admin)
    AllocSvc->>+UoW: begin_locked_tx(unit_id, household_id)
    AllocSvc->>UoW: update occupancy_history (status=ACTIVE, handover_confirmed_at)
    AllocSvc->>UoW: update housing_units (occupancy_status=OCCUPIED, maintenance_status=NORMAL)
    AllocSvc->>UoW: update allocation_proposals (status=HANDED_OVER) + audit_events
    AllocSvc->>UoW: commit()
    deactivate UoW
    AllocSvc-->>-API: 200 OK (เข้าอยู่สำเร็จ)
    API-->>-Admin: บันทึกวันเข้าอยู่เรียบร้อย (พร้อมแจ้งเตือนพนักงาน)
```

---

### 3.3 SEQ-03 (F2-A): ระหว่างพัก — แจ้งซ่อมผ่านกลุ่ม LINE เดิม, Bot คัดข้อความ, PII Masking, LLM สกัด 4 ช่อง (พร้อม Manual Fallback) และจ่ายงานช่าง 3 กลุ่ม

```mermaid
sequenceDiagram
    autonumber
    actor Res as พนักงานผู้พัก (RESIDENT)
    participant LINE as LINE Messaging API
    participant WH as LineWebhookRouter
    participant Bot as LineBotFilterAdapter
    participant Svc as MaintenanceTriageService
    participant Mask as PiiMasker
    participant LLM as ILlmProvider & SchemaValidator
    participant UoW as UnitOfWork & Repos (PostgreSQL)
    participant Outbox as NotificationOutboxService

    Res->>LINE: พิมพ์ข้อความในกลุ่ม LINE บ้านพักเดิม
    LINE->>+WH: POST /webhooks/line (event, X-Line-Signature)
    WH->>Bot: verify_signature(raw_body, signature)
    WH->>+Svc: handle_line_message(event)
    Svc->>UoW: RepairRepository.upsert_line_message(line_message_id)

    alt Webhook ซ้ำ (line_message_id มีอยู่แล้ว)
        UoW-->>Svc: duplicate=true
        Svc-->>WH: Skip (Idempotent)
    else ข้อความใหม่
        Svc->>Bot: classify_is_repair(raw_text)
        alt ไม่ใช่ข้อความแจ้งซ่อม (สนทนาทั่วไป)
            Bot-->>Svc: is_repair=false
            Svc->>UoW: update line_inbound_messages (is_repair_message=false)
            Svc-->>WH: Ignore (ไม่สร้างคำร้อง)
        else เป็นข้อความแจ้งซ่อม
            Bot-->>Svc: is_repair=true
            Svc->>UoW: HouseholdRepository.find_active_unit_by_line_user(line_user_id)
            UoW-->>Svc: user_id, household_id, unit_id
            Svc->>Mask: mask_text(raw_text)
            Mask-->>Svc: masked_text (ลบชื่อ/เบอร์/รหัสก่อนส่งออก)
            Svc->>+LLM: extract_repair_fields(masked_text, strategy, prompt_version)
            LLM->>LLM: PydanticRepairSchemaValidator.validate_json(raw_json)
            LLM-->>-Svc: LlmExtractionRun (4 ช่อง หรือ error/timeout)
            Svc->>UoW: RepairRepository.save_extraction_run(extraction_run)

            alt LLM สกัดสำเร็จและผ่าน JSON Schema
                Svc->>+UoW: begin_tx()
                Svc->>Svc: route_tech_group(category) -> ELECTRICAL|CIVIL|SERVICE
                Svc->>UoW: save repair_requests (status=RECEIVED) + repair_status_history
                opt urgency == DANGEROUS (ไฟฟ้ารั่ว / แก๊สรั่ว ฯลฯ)
                    Svc->>Outbox: enqueue(HAZARDOUS_ALERT, key="dangerous:<repair_id>", to=Admin)
                end
                Svc->>Outbox: enqueue(TECH_DISPATCH, to=assigned_tech_group)
                Svc->>Outbox: enqueue(LINE_REPLY, ticket_code + ลิงก์ตรวจแก้ผลสกัด)
                Svc->>UoW: commit()
                deactivate UoW
            else LLM ล้มเหลว / Timeout / Schema ไม่ผ่าน (Manual Fallback)
                Svc->>Outbox: enqueue(LINE_REPLY, แจ้งลิงก์แบบฟอร์มกรอกเองโดยคงข้อความเดิม)
                Note over Res,Svc: ผู้พักเข้าเว็บกรอก 4 ช่องเองผ่าน POST /repair-requests (is_manual_fallback=true) โดยข้อมูลไม่สูญหาย
            end
        end
    end
    deactivate Svc
    WH-->>-LINE: 200 OK
    LINE-->>Res: ตอบกลับเลขงาน (ticket_code) พร้อมจุดตรวจแก้ไขหากระบบแยกผิด
```

---

### 3.4 SEQ-04 (F2-B): ระหว่างพัก — ช่างประเมินงาน, ใบ JR เกินเกณฑ์, บันทึกค่าใช้จ่ายจริง และผู้พักกดรับงานให้ดาว (รองรับส่งกลับแก้ไข)

```mermaid
sequenceDiagram
    autonumber
    actor Tech as ช่างเฉพาะกลุ่ม (TECHNICIAN)
    actor Admin as แอดมิน (HR)
    actor HRHead as หัวหน้า HR (HR_HEAD)
    actor Res as พนักงานผู้พัก (RESIDENT)
    participant API as RepairRouter
    participant Guard as AuthGuardMiddleware
    participant Svc as MaintenanceTriageService
    participant UoW as UnitOfWork & Repos (PostgreSQL)
    participant Outbox as NotificationOutboxService

    Note over Admin: เคสระดับ DANGEROUS แสดงบนสุดในคิวแอดมิน (ตรวจ/ปรับความเร่งด่วนได้พร้อม audit)
    Tech->>+API: POST /repair-requests/{id}/assess (cost_items, est_total, manual_jr_flag)
    API->>Guard: assert_tech_group_scope(Tech, repair.assigned_tech_group)
    API->>+Svc: assess_repair(repair_id, estimate, Tech)
    Svc->>UoW: save repair_cost_items (estimated)
    Svc->>Svc: requires_jr_approval(JR_COST_THRESHOLD_THB)

    alt งานใหญ่ / เกินเกณฑ์ X บาท (ต้องออกใบ JR)
        Svc->>UoW: save jr_approvals (PENDING_HR_APPROVAL) + repair status=ON_HOLD (hold_reason="รอใบ JR")
        Svc->>Outbox: enqueue(JR_NOTIFICATION, to=Admin & HRHead)
        Svc-->>API: 200 OK (รอแอดมินส่งต่อหัวหน้า HR อนุมัติใบ JR)
    else งานซ่อมทั่วไป (ไม่เกินเกณฑ์)
        Svc->>UoW: update repair status=IN_PROGRESS, workflow_stage=REPAIRING + repair_status_history
        Svc-->>API: 200 OK (รับงานและซ่อมได้เลย)
    end
    deactivate Svc
    API-->>-Tech: แสดงสถานะงาน (รออนุมัติใบ JR หรือเริ่มดำเนินงานซ่อม)

    opt กรณีงานเกินเกณฑ์และต้องออกใบ JR
        Admin->>+API: POST /jr-approvals/{jr_id}/submit (ตรวจและส่งต่อ)
        API->>Guard: require_role(Admin, [ADMIN])
        API->>+Svc: forward_jr_to_hr_head(jr_id, Admin)
        Svc->>UoW: update jr_approvals.submitted_by_admin_id + audit_events
        Svc-->>-API: 200 OK
        API-->>-Admin: ส่งใบ JR ถึงหัวหน้า HR แล้ว

        HRHead->>+API: POST /jr-approvals/{jr_id}/decision (APPROVED / REJECTED)
        API->>Guard: require_role(HRHead, [HR_HEAD])
        API->>+Svc: decide_jr(jr_id, decision, note, HRHead)
        Svc->>UoW: update jr_approvals + repair status=IN_PROGRESS (หากอนุมัติ) + repair_status_history + audit_events
        Svc-->>-API: 200 OK
        API-->>-HRHead: บันทึกผลพิจารณาใบ JR
    end

    Tech->>+API: PATCH /repair-requests/{id}/complete-work (actual_cost_items, actual_cost_thb)
    API->>Guard: assert_tech_group_scope(Tech, repair.assigned_tech_group)
    API->>+Svc: mark_ready_for_acceptance(repair_id, actual_items, Tech)
    Svc->>UoW: update repair_cost_items (actual) + repair.actual_cost_thb + workflow_stage=PENDING_RESIDENT_ACCEPTANCE
    Svc->>Outbox: enqueue(แจ้งผู้พักตรวจรับงาน)
    Svc-->>-API: 200 OK
    API-->>-Tech: แจ้งผลซ่อมกลับไปยังเจ้าของบ้านแล้ว

    Res->>+API: POST /repair-requests/{id}/accept (decision, star_rating, feedback_comment)
    API->>Guard: assert_unit_ownership(Res, repair.unit_id)
    API->>+Svc: record_resident_acceptance(repair_id, decision, stars, comment, Res)
    Svc->>+UoW: begin_tx()
    Svc->>UoW: save repair_acceptances
    alt ผู้พักกดยืนยันรับงาน (ACCEPTED)
        Svc->>UoW: update repair status=COMPLETED, workflow_stage=CLOSED + repair_status_history
        Svc->>UoW: recalculate housing_units.maintenance_status + audit_events
        Note over UoW: ข้อมูลสะสมเข้าประวัติรายหลัง รายงานต้นทุน และชั้นข้อมูล Heatmap
    else ยังไม่เรียบร้อย (REJECTED_REWORK)
        Svc->>UoW: update repair status=IN_PROGRESS, workflow_stage=REWORK_REQUESTED + repair_status_history
        Svc->>Outbox: enqueue(TECH_DISPATCH, แจ้งช่างกลับไปแก้ไข)
    end
    Svc->>UoW: commit()
    deactivate UoW
    Svc-->>-API: 200 OK
    API-->>-Res: บันทึกผลการรับงานและคะแนนความพึงพอใจเรียบร้อย
```

---

### 3.5 SEQ-05 (F3): บำรุงรักษาเชิงป้องกันตามรอบ — Scheduler, Outbox Worker (Retry ≤ 2) และการเปิดงานซ่อมเมื่อพบชำรุด

```mermaid
sequenceDiagram
    autonumber
    participant Sched as PreventiveAndDigestScheduler (Cron/Worker)
    participant Worker as OutboxDeliveryWorker
    participant SMTP as SmtpEmailClient
    actor Tech as ช่างเฉพาะกลุ่ม (TECHNICIAN)
    participant API as PreventiveRouter
    participant Guard as AuthGuardMiddleware
    participant PMSvc as PreventiveMaintenanceService
    participant MaintSvc as MaintenanceTriageService
    participant UoW as UnitOfWork & Repos (PostgreSQL)
    participant Outbox as NotificationOutboxService

    Note over Sched: ทำงานแยกจากเว็บ (Timezone: Asia/Bangkok, Single Leader)
    Sched->>+UoW: InspectionRepository.find_due_soon_and_overdue(local_date)
    UoW-->>-Sched: due_occurrences
    Sched->>+UoW: RepairRepository.find_stale_open_repairs(stale_threshold_days)
    UoW-->>-Sched: stale_repairs

    loop ทุกรายการตรวจที่ใกล้หรือเกินกำหนด
        Sched->>Outbox: enqueue(PM_DUE_REMINDER, key="pm_due:<occ_id>:<local_date>", to=responsible_tech_group)
    end
    Sched->>Outbox: enqueue(DAILY_DIGEST, key="daily:scg_ts:<local_date>", to=Admin_Central_Inbox)

    Note over Worker: ประมวลผลงานแจ้งเตือนแบบ Asynchronous (กันส่งซ้ำ + ลองใหม่ไม่เกิน 2 ครั้ง)
    Worker->>+UoW: OutboxRepository.claim_pending_batch()
    UoW-->>-Worker: outbox_events
    loop แต่ละ Outbox Event
        Worker->>+SMTP: send_email(recipient, subject, body, idempotency_key)
        SMTP-->>-Worker: delivery_result (message_id หรือ error)
        alt ส่งสำเร็จ
            Worker->>UoW: record_delivery_attempt(SUCCESS) + outbox status=SENT
        else เกิด Transient Error และ attempt_count < 3 (Retry ≤ 2)
            Worker->>UoW: record_delivery_attempt(TRANSIENT_ERROR) + increment attempt_count (คง status=PENDING)
        else เกินเพดาน 3 ครั้ง หรือ Permanent Error
            Worker->>UoW: record_delivery_attempt(PERMANENT_ERROR) + outbox status=FAILED
        end
    end

    Note over Tech: ช่างเข้าตรวจหน้างานตามรอบและบันทึกผล
    Tech->>+API: POST /inspection-occurrences/{id}/complete (result, completed_on, material_cost, idempotency_key)
    API->>Guard: assert_tech_group_scope(Tech, plan.responsible_tech_group)
    API->>+PMSvc: complete_inspection(occ_id, result, completed_on, idempotency_key, Tech)
    PMSvc->>UoW: find_by_close_idempotency_key(idempotency_key)

    alt ปิดตรวจซ้ำด้วยคีย์เดิม
        UoW-->>PMSvc: existing_completed_occurrence
        PMSvc-->>API: 200 OK (คืนผลเดิม ไม่สร้างรอบตรวจซ้ำ)
    else ปิดตรวจรอบใหม่ — Transaction เดียว
        PMSvc->>+UoW: begin_tx()
        PMSvc->>PMSvc: calculate_next_due_date(completed_on, interval_months)
        Note right of PMSvc: กฎปฏิทิน: เช่น 31 ม.ค. + 1 เดือน -> 28/29 ก.พ.
        PMSvc->>UoW: complete_and_create_next(occ, next_occ linked via next_occurrence_id)
        opt result == DEFECT_FOUND (พบความเสียหายระหว่างตรวจ)
            PMSvc->>MaintSvc: spawn_from_inspection(occ, Tech)
            MaintSvc->>UoW: create repair_requests (work_origin=PREVENTIVE_INSPECTION, source_inspection_id=occ_id)
            MaintSvc->>Outbox: enqueue(TECH_DISPATCH, ส่งเข้าคิวงานซ่อม F2 ทันที)
        end
        PMSvc->>UoW: AuditRepository.record(INSPECTION_COMPLETED)
        PMSvc->>UoW: commit()
        deactivate UoW
        PMSvc-->>API: 200 OK (บันทึกผลตรวจและวันครบกำหนดรอบถัดไป)
    end
    deactivate PMSvc
    API-->>-Tech: แสดงวันตรวจรอบถัดไปและเลขงานซ่อม (ถ้ามี)
```

---

### 3.6 SEQ-06 (F4): ข้อมูลครัวเรือน กฎความจุ/สัตว์เลี้ยง (บ้านพัก vs หอพัก) และการแสดงผังโซน/Heatmap ตามสิทธิ์ RBAC

```mermaid
sequenceDiagram
    autonumber
    actor Admin as แอดมิน (HR)
    actor UserAny as ผู้ใช้ (ADMIN / EXEC / HR_HEAD / TECH / RESIDENT)
    participant API as MapReportRouter
    participant Guard as AuthGuardMiddleware
    participant Svc as HouseholdRegistryService
    participant Val as HardConstraintValidator
    participant UoW as UnitOfWork & Repos (PostgreSQL)

    rect rgb(245, 243, 255)
        Note over Admin,UoW: ส่วนที่ 1 — บันทึก/อัปเดตข้อมูลสมาชิก ญาติ บุคคลภายนอก และสัตว์เลี้ยง
        Admin->>+API: PUT /households/{id}/profile (members, pets, shift)
        API->>Guard: require_role(Admin, [ADMIN])
        API->>+Svc: update_household_profile(household_id, members, pets, shift, Admin)
        Svc->>UoW: โหลด active occupancy_history และ housing_units
        Svc->>Val: validate_household_unit_rules(household, unit)
        Note right of Val: นับเฉพาะสมาชิกที่ is_temporary_visitor=false<br/>ตรวจ approved_capacity และ max_pets_allowed (บ้านพัก vs หอพัก)
        alt ละเมิดความจุหรือโควตาสัตว์เลี้ยงตามประเภทที่พัก
            Val-->>Svc: RuleViolation (ระบุข้อจำกัดที่ไม่ผ่าน)
            Svc-->>API: 422 Unprocessable Entity (แจ้งเตือนก่อนบันทึก)
        else ผ่านเงื่อนไขบริษัท
            Val-->>Svc: Valid
            Svc->>UoW: HouseholdRepository.save_household_members_and_pets() + AuditRepository.record()
            Note right of UoW: ข้อมูลที่อัปเดตพร้อมส่งต่อไปใช้ใน Feature Snapshot ของ F1 (AI Clustering/CP-SAT)
            Svc-->>API: 200 OK (อัปเดตทะเบียนครัวเรือนสำเร็จ)
        end
        deactivate Svc
        API-->>-Admin: แสดงผลตรวจกฎและอัปเดตข้อมูลครัวเรือน
    end

    rect rgb(240, 253, 244)
        Note over UserAny,UoW: ส่วนที่ 2 — เรียกดูผังที่พัก โซนเด็กเล็ก/สัตว์เลี้ยง และ Heatmap ความถี่งานซ่อมตามสิทธิ์ RBAC
        UserAny->>+API: GET /map/overview?time_range=90D&category=ALL
        API->>Guard: verify_jwt(token) -> UserContext(role, technician_group, unit_id)
        API->>+Svc: query_map_and_heatmap(filters, actor)
        Svc->>UoW: HousingRepository.get_units_with_adjacencies(filters)
        Svc->>UoW: RepairRepository.aggregate_heatmap_and_costs(time_range, category)

        alt role IN (ADMIN, EXECUTIVE, HR_HEAD)
            Svc->>UoW: HouseholdRepository.list_zone_demographics(has_young_children, has_pets)
            Svc-->>API: ผังครบทุกโซน + สถานะพัก/ซ่อมแยกชั้น + Heatmap + โซนเด็กเล็ก/สัตว์เลี้ยง (ตามสิทธิ์) + ต้นทุนรายหลัง
        else role == TECHNICIAN
            Svc-->>API: เฉพาะหน่วยที่มีงานซ่อม/ตรวจตามรอบใน technician_group ของตน (ไม่ส่งข้อมูลส่วนตัวครัวเรือน/โควตา)
        else role == RESIDENT
            Svc-->>API: เฉพาะหน่วยพัก unit_id และสถานะคำร้องของตนเอง (ไม่ส่งข้อมูลเพื่อนบ้าน)
        end
        deactivate Svc
        API-->>-UserAny: เรนเดอร์แผนผังคงที่และชั้นข้อมูลตามสิทธิ์
    end
```

---

## 4. ตารางตรวจความสอดคล้องข้ามแผนภาพ (Cross-Diagram Consistency & Traceability Matrix)

ตารางนี้ตรวจสอบให้มั่นใจว่าทุกฟังก์ชันในข้อเสนอโครงการฉบับ Merge (16 ฟังก์ชัน / 41 คะแนน + 4 ฟีเจอร์หลัก) เชื่อมโยงครบทุกชั้นตั้งแต่ **บทบาทสิทธิ์ → ER Tables → Domain/Design Classes → Sequence Diagrams → เจ้าของงาน** โดยไม่มีตารางหรือคลาสกำพร้า

| ฟีเจอร์หลัก | รหัสฟังก์ชัน (ผู้รับผิดชอบ) | บทบาทสิทธิ์ที่เกี่ยวข้อง | ตารางใน ER Diagram | คลาสหลัก (Domain & System Design) | Sequence Diagram ที่ครอบคลุม |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ฐานระบบ & RBAC** | `SW01` (วรวิริยะ) | ทั้ง 5 บทบาทสิทธิ์ | `users`, `employees`, `departments`, `audit_events` | `User`, `Employee`, `Department`, `AuthGuardMiddleware`, `AuditRepository` | `SEQ-01` – `SEQ-06` (ตรวจทุก Endpoint) |
| **F4: ข้อมูลที่พัก ครัวเรือน & ผังโซน** | `SW02` (วรวิริยะ)<br>`SW04` (ธนกฤต) | `ADMIN`, `EXECUTIVE`, `HR_HEAD`, `TECHNICIAN`, `RESIDENT` | `buildings`, `housing_units`, `unit_adjacencies`, `households`, `household_members`, `household_pets`, `occupancy_history` | `Building`, `HousingUnit`, `UnitAdjacency`, `Household`, `HouseholdMember`, `HouseholdPet`, `HouseholdRegistryService`, `MapReportRouter`, `HardConstraintValidator` | `SEQ-06` (ตรวจกฎความจุ/สัตว์เลี้ยง + ผังโซน & Heatmap ตามสิทธิ์) |
| **F1-A: โควตา AI จัดสรร & อนุมัติห้อง/โมเดลพิเศษ** | `SW03` (สุพจน์)<br>`AI01` (วรวิริยะ)<br>`AI02`, `AI03` (ธนกฤต)<br>`AI04`, `AI05` (สุพจน์) | `ADMIN`, `EXECUTIVE` | `quota_buckets`, `entitlement_history`, `feature_snapshots`, `lifestyle_clusters`, `cluster_compatibility_matrix`, `allocation_runs`, `allocation_options`, `allocation_proposals`, `occupancy_history` | `QuotaBucket`, `EntitlementRecord`, `LifestyleCluster`, `AllocationRun`, `AllocationOption`, `AllocationProposal`, `AllocationRouter`, `AllocationService`, `HouseholdFeaturePipeline`, `ClusteringEngine`, `MultiObjectiveAllocationSolver`, `HardConstraintValidator`, `UnitOfWork` | `SEQ-01` (K-Means + CP-SAT + โมเดลพิเศษ + ล็อก Transaction ตรวจซ้ำ) |
| **F1-B: ซ่อมใหญ่ก่อนเข้าพัก & ส่งมอบ** | `SW03` (สุพจน์)<br>`SW05` (ธนกฤต) | `TECHNICIAN`, `ADMIN`, `HR_HEAD`, `RESIDENT` | `allocation_proposals`, `repair_requests`, `repair_cost_items`, `jr_approvals`, `occupancy_history`, `housing_units` | `RepairRequest`, `RepairCostItem`, `JrApproval`, `OccupancyRecord`, `MaintenanceTriageService`, `AllocationService` | `SEQ-02` (สำรวจซ่อมใหญ่ + ใบ JR + พนักงานติดตาม + ส่งมอบเข้าอยู่) |
| **F2: แจ้งซ่อม LINE Bot + LLM + ช่าง 3 กลุ่ม + ใบ JR + รับงาน/ให้ดาว** | `SW05` (ธนกฤต)<br>`AI06` (ธนกฤต)<br>`IN01`, `IN02` (สุพจน์) | `RESIDENT`, `ADMIN`, `TECHNICIAN` (3 กลุ่ม), `HR_HEAD`, `EXECUTIVE` | `line_inbound_messages`, `llm_extraction_runs`, `repair_requests`, `repair_cost_items`, `jr_approvals`, `repair_status_history`, `repair_acceptances`, `notification_outbox` | `LineInboundMessage`, `LlmExtractionRun`, `RepairRequest`, `RepairCostItem`, `JrApproval`, `RepairAcceptance`, `LineWebhookRouter`, `LineBotFilterAdapter`, `PiiMasker`, `ILlmProvider` (`LocalOllamaLlmAdapter`, `CloudApiLlmAdapter`), `PydanticRepairSchemaValidator`, `RepairRouter`, `MaintenanceTriageService` | `SEQ-03` (LINE Bot + PII + LLM + Fallback + เคสอันตราย + จ่ายช่าง)<br>`SEQ-04` (ประเมินราคา + JR + ลงค่าใช้จ่ายจริง + รับงาน/ให้ดาว/ส่งแก้) |
| **F3: บำรุงรักษาตามรอบ & อีเมล/Outbox อัตโนมัติ** | `SW06` (วรวิริยะ)<br>`SW07` (วรวิริยะ)<br>`IN03` (วรวิริยะ) | `ADMIN`, `TECHNICIAN`, `EXECUTIVE` | `inspection_plans`, `inspection_occurrences`, `repair_requests`, `notification_outbox`, `notification_delivery_attempts` | `InspectionPlan`, `InspectionOccurrence`, `NotificationOutbox`, `NotificationDeliveryAttempt`, `PreventiveRouter`, `PreventiveMaintenanceService`, `PreventiveAndDigestScheduler`, `OutboxDeliveryWorker`, `NotificationOutboxService`, `SmtpEmailClient` | `SEQ-05` (Scheduler + Outbox Retry ≤ 2 + ปิดตรวจกันซ้ำ + เปิดงานซ่อมเมื่อพบชำรุด) |

---

## 5. รายการตรวจความสมบูรณ์ (Self-Audit & Verification Boundaries)

- **ความสอดคล้องของตารางและคลาส:** ตารางทั้ง 30 ตารางใน `ER-00` ปรากฏครบใน `ER-01` (18 ตาราง) และ `ER-02` (12 ตาราง + 4 Bridge FKs) และมีตัวแทนใน Domain Class Diagram (`CLS-01A`, `CLS-01B`) รวมถึง Repository ใน System Design Class Diagram (`CLS-02`) ครบทุกตาราง
- **ความสอดคล้องของเมธอดและสายเรียก:** ทุกเมธอดใน `SEQ-01` ถึง `SEQ-06` ประกาศไว้ตรงกันใน `CLS-02` และไม่เรียกข้ามชั้นสิทธิ์ (`AuthGuardMiddleware`) หรือข้ามธุรกรรม (`UnitOfWork`)
- **ขอบเขตเอกสารนี้:** เป็น **แบบแปลนสถาปัตยกรรม (Architectural Blueprint)** สำหรับทบทวนความสอดคล้องก่อนเขียน Migration/โค้ด และก่อนเรนเดอร์เป็นภาพสำหรับใส่เล่มรายงาน ยังไม่ใช่โค้ดฐานข้อมูลหรือ API ที่รันบนเซิร์ฟเวอร์จริง
