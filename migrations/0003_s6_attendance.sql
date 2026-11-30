CREATE TABLE IF NOT EXISTS s6_attendance_entries (
 roll_number TEXT NOT NULL,
 date TEXT NOT NULL,
 slot_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('present','absent','duty','cancelled')),
 actual_subject TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(roll_number,date,slot_id)
);
