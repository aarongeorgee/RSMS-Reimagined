-- Fresh demo accounts only. Existing accounts and passwords are never replaced.
INSERT OR IGNORE INTO students(roll_number,name,email,program,branch,semester,section) VALUES('DEMO001','Demo Student','demo.student@example.invalid','B.Tech Computer Science','Computer Science',6,'A');
INSERT OR IGNORE INTO users(email,password_hash,role,student_roll_number) VALUES('demo@rsms.local','d3ad9315b7be5dd53b31a273b3b3aba5defe700808305aa16a3062b76658a791','student','DEMO001');
INSERT OR IGNORE INTO users(email,password_hash,role,student_roll_number) VALUES('faculty@rsms.local','d3ad9315b7be5dd53b31a273b3b3aba5defe700808305aa16a3062b76658a791','faculty','DEMO001');
