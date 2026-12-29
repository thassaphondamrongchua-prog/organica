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
| E หรือ Enter | คุยกับ NPC อ่านกระดานเควส เปิดประตู (มือถือ: แตะปุ่มที่ขึ้นบนจอ) |
| H | กลับโรงเตี๊ยม |
| M / J / B | เปิดภารกิจ / สมุดปฏิกิริยา / กระเป๋า |

## โรงเตี๊ยมและเควส

เกมเริ่มที่โรงเตี๊ยมขวดก้นกลมในปราสาทสถาบัน รับเควสแล้วฉากเปลี่ยนไปยังเขตของเควสนั้น ทำครบแล้วกลับมาส่งกับคนที่ให้เควส

- มี 12 เควส: 11 เควสฝึกปฏิกิริยาละหนึ่งเควส และเควสปิดท้ายคือไคเมราสี่หมู่ฟังก์ชัน
- NPC ตั้งชื่อตามคำนำหน้าจำนวนคาร์บอนของ IUPAC ได้แก่ เมทัส (1) เอทิลา (2) โพรพา (3) และบิวทัน (4)
- เอทิลาถามทบทวนได้ทุกเมื่อ โพรพาดูแลอุปกรณ์และสกิล บิวทันบอกร่องรอยของปฏิกิริยาที่ยังไม่พบ
- ทำเควสซ้ำเพื่อฝึกได้ การรับและส่งเควสทุกครั้งอยู่ในไฟล์ CSV

## อุปกรณ์และการอัปเกรดสกิล

- ล้มมอนสเตอร์หมู่ไหน ได้ผลึกของหมู่นั้น ผลึกใช้อัปเกรดได้เฉพาะปฏิกิริยาที่หมู่นั้นเป็นสารตั้งต้น
- ก่อนอัปเกรดต้องตอบคำถามเรื่องปฏิกิริยานั้นให้ถูก ตอบผิดไม่เสียผลึก แต่ต้องใช้ปฏิกิริยานั้นให้สำเร็จอีก 1 ครั้งก่อนลองใหม่
- อุปกรณ์มี 4 ช่อง คือ แท่งแก้วคนสาร เสื้อกาวน์ แว่นนิรภัย และถุงมือแล็บ แต่ละชิ้นเพิ่มพลังเมื่อสู้กับหมู่ฟังก์ชันของชิ้นนั้น
- ผลการตอบคำถามอยู่ในไฟล์ CSV ที่ส่งออกจากเมนู

## ภารกิจรายวัน

ผู้เล่นแต่ละคนได้ภารกิจวันละ 3 ข้อ เลือกจากประวัติการเล่นของตัวเอง

- โจมตีแพ้ทางหมู่ฟังก์ชันที่ยังฝึกน้อยหรือพลาดบ่อย 5 ครั้ง ไม่นับการเผาไหม้
- ค้นพบปฏิกิริยาใหม่จากคำใบ้ หรือใช้ปฏิกิริยาที่ใช้น้อยที่สุดให้แพ้ทาง 3 ครั้ง
- ตอบคำถามทบทวนถูก 3 ข้อ เริ่มจากปฏิกิริยาที่เคยตอบผิด
- ภารกิจที่สำเร็จและคำตอบทุกข้ออยู่ในไฟล์ CSV

## พัฒนา

```
npm install
npm run dev      เปิดเกมที่ http://localhost:5188
npm test         ตรวจการดุลสมการ กติกาแพ้ทาง และเฉลยข้อสอบ
npm run icons    สร้างไอคอนทุกขนาดจาก assets/icon.svg
npm run win      สร้างตัวติดตั้ง Windows ในโฟลเดอร์ release
```

`src/chem.js` สารและปฏิกิริยา, `src/gear.js` อุปกรณ์และคำถามอัปเกรด, `src/missions.js` ภารกิจรายวัน, `src/quests.js` เควสและ NPC, `src/quiz.js` ข้อสอบ, `src/tavern.js` โรงเตี๊ยม, `src/world.js` ทุ่ง, `src/people.js` ตัวละครคน, `src/actors.js` ผู้เล่นและโมเลกุล, `src/main.js` ระบบเกม, `src/ui.js` หน้าจอ

### สร้างโมเดลใหม่

ใช้ Blender 5.3 และชุดโมเดลฟรี 6 ชุดของ Quaternius (แตกไฟล์ไว้โฟลเดอร์ละชุด) ไฟล์ใน `public/models` สร้างจากคำสั่งนี้

```
blender -b --factory-startup -P scripts/models/people.py -- <ชุดโมเดล> <ปลายทาง>
blender -b --factory-startup -P scripts/models/tavern.py -- <ชุดโมเดล> <ปลายทาง> 56
node scripts/models/pack.js <ชุดโมเดล> <ปลายทาง>
```

## ที่มาของส่วนประกอบ

ระบบเกม เนื้อหาเคมี มอนสเตอร์โมเลกุล การจัดฉาก ไอคอน และเสียงสร้างขึ้นใหม่ในโปรเจกต์นี้ โดยใช้ AI (Claude) ช่วยพัฒนา ส่วนที่มาจากภายนอก:

- โมเดลคน เสื้อผ้า ท่าทาง เครื่องเรือน ชิ้นส่วนอาคาร และลายผิว โดย [Quaternius](https://quaternius.com) สัญญา CC0 1.0: [Modular Character Outfits](https://quaternius.itch.io/modular-character-outfits-fantasy), [Universal Base Characters](https://quaternius.itch.io/universal-base-characters), [Universal Animation Library](https://quaternius.itch.io/universal-animation-library) และ [ชุดที่ 2](https://quaternius.itch.io/universal-animation-library-2), [Fantasy Props](https://quaternius.itch.io/fantasy-props-megakit), [Medieval Village](https://quaternius.itch.io/medieval-village-megakit)
- [three.js](https://threejs.org) สัญญา MIT
- ฟอนต์ Charm และ IBM Plex Sans Thai สัญญา SIL Open Font License 1.1
- [Electron](https://www.electronjs.org) สัญญา MIT
