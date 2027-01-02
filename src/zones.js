// เขตในทุ่งรอบสถาบัน: air = บรรยากาศของเขต [หมอก, ฟ้าสูง, แสงแดด, แสงเงา, ระยะหมอก]
export const ZONES = [
  { id: 'hydro', name: 'ทุ่งไฮโดรคาร์บอน', level: 1, x: 46, z: 2, r: 22, ground: '#66733f', glow: '#8fe0b5', air: ['#b9a27c', '#4a5f86', '#ffd29a', '#8f9ab0', 150] },
  { id: 'alcohol', name: 'บึงไฮดรอกซิล', level: 2, x: 34, z: 50, r: 20, ground: '#40584f', glow: '#74c8ff', air: ['#6d8a92', '#22384f', '#b9d8e0', '#5f8090', 78] },
  { id: 'acid', name: 'หุบเขาคาร์บอกซิล', level: 3, x: -34, z: 50, r: 20, ground: '#6e4a3d', glow: '#ff8d78', air: ['#a4533b', '#3a1a22', '#ff9a5c', '#7a4a4a', 90] },
  { id: 'ester', name: 'สวนกลิ่นเอสเทอร์', level: 4, x: -46, z: 2, r: 22, ground: '#7a6a35', glow: '#ffc070', air: ['#d6a262', '#5a4a72', '#ffc06a', '#a08a78', 130] },
  { id: 'boss', name: 'ลานไคเมรา', level: 6, x: 0, z: 84, r: 15, ground: '#3f3550', glow: '#c39bff', air: ['#3c2c55', '#0e0b1e', '#b79cff', '#4a3f6a', 70] },
];
export const CAMPUS = { name: 'ลานสถาบัน', air: ['#a98a86', '#39406a', '#ffc48c', '#8d88a8', 170] };
