# Organica สถาบันเวทเคมีอินทรีย์

เกม 3D ผสมสารเคมีอินทรีย์สู้มอนสเตอร์ สำหรับนักเรียนมัธยมปลาย

## ติดตั้ง

| เครื่อง | วิธี |
|---|---|
| iPhone / iPad | เปิด https://thassaphondamrongchua-prog.github.io/organica/ ใน Safari กดปุ่มแชร์ แล้วเลือก "เพิ่มไปยังหน้าจอโฮม" |
| Android | ดาวน์โหลด [Organica-Android.apk](https://github.com/thassaphondamrongchua-prog/organica/releases/download/beta/Organica-Android.apk) |
| Windows | ดาวน์โหลด [Organica-Windows.exe](https://github.com/thassaphondamrongchua-prog/organica/releases/download/beta/Organica-Windows.exe) |

## เล่น

| ปุ่ม | ใช้ทำอะไร |
|---|---|
| W A S D | เดิน (มือถือ: ลากนิ้วฝั่งซ้าย) |
| ลากเมาส์ / ลูกกลิ้ง | หมุนกล้อง / ซูม |
| 1–6, Q E R T F G C V | เลือกสาร |
| 7 8 9 0 - | เลือกภาวะ |
| Space | ผสม |
| Tab หรือคลิก | เปลี่ยนเป้าหมาย |
| Backspace | ล้างขวด |
| J / B | เปิดสมุดปฏิกิริยา / กระเป๋า |

## อุปกรณ์และการอัปเกรดสกิล

- ล้มมอนสเตอร์หมู่ไหน ได้ผลึกของหมู่นั้น ผลึกใช้อัปเกรดได้เฉพาะปฏิกิริยาที่หมู่นั้นเป็นสารตั้งต้น
- ก่อนอัปเกรดต้องตอบคำถามเรื่องปฏิกิริยานั้นให้ถูก ตอบผิดไม่เสียผลึก แต่ต้องใช้ปฏิกิริยานั้นให้สำเร็จอีก 1 ครั้งก่อนลองใหม่
- อุปกรณ์มี 4 ช่อง คือ แท่งแก้วคนสาร เสื้อกาวน์ แว่นนิรภัย และถุงมือแล็บ แต่ละชิ้นเพิ่มพลังเมื่อสู้กับหมู่ฟังก์ชันของชิ้นนั้น
- ผลการตอบคำถามอยู่ในไฟล์ CSV ที่ส่งออกจากเมนู

## พัฒนา

```
npm install
npm run dev      เปิดเกมที่ http://localhost:5188
npm test         ตรวจการดุลสมการ กติกาแพ้ทาง และเฉลยข้อสอบ
npm run icons    สร้างไอคอนทุกขนาดจาก assets/icon.svg
npm run win      สร้างตัวติดตั้ง Windows ในโฟลเดอร์ release
```

`src/chem.js` สารและปฏิกิริยา, `src/gear.js` อุปกรณ์และคำถามอัปเกรด, `src/quiz.js` ข้อสอบ, `src/world.js` ฉาก, `src/actors.js` ตัวละครและโมเลกุล, `src/main.js` ระบบเกม, `src/ui.js` หน้าจอ

## ที่มาของส่วนประกอบ

โมเดล ฉาก ไอคอน และเสียงสร้างขึ้นใหม่ด้วยโค้ดในโปรเจกต์นี้ โดยใช้ AI (Claude) ช่วยพัฒนา ส่วนที่มาจากภายนอก:

- [three.js](https://threejs.org) สัญญา MIT
- ฟอนต์ Charm และ IBM Plex Sans Thai สัญญา SIL Open Font License 1.1
- [Electron](https://www.electronjs.org) สัญญา MIT
