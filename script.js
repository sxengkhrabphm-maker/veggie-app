// --- [ Firebase Configuration ] ---
const firebaseConfig = {
    apiKey: "AIzaSyBeVnbk0ItLGtPLo9ik7oY58R5AlAz6IUQ",
    authDomain: "vegetable-app-9411d.firebaseapp.com",
    databaseURL: "https://vegetable-app-9411d-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "vegetable-app-9411d",
    appId: "1:194719333170:web:f17ef89b324c6c14fe352"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

let members = [];
let selectedMember = null;
let currentUserId = ""; 

// โหลดข้อมูลเรียลไทม์
db.ref('members').on('value', (snap) => {
    const data = snap.val();
    members = data ? Object.keys(data).map(key => ({ ...data[key], id: key })) : [];
    renderMembers(); 
    if (currentUserId) {
        const user = members.find(m => m.id === currentUserId);
        if (user) { updateUI(user); loadHistoryUser(user.id); }
    }
});

// บันทึกยอดขาย (ก=3฿, ข=2฿, ค=2฿)
function saveData() {
    const wInput = document.getElementById('weight-input');
    const cat = document.getElementById('veggie-category').value;
    const w = parseFloat(wInput.value);
    const now = new Date();
    const ts = `${now.toLocaleDateString('th-TH')} ${now.toLocaleTimeString('th-TH', {hour:'2-digit', minute:'2-digit'})}`;

    if (!selectedMember || isNaN(w) || w <= 0) return alert("⚠️ กรุณากรอกน้ำหนักให้ถูกต้อง");

    let price = 2; // ราคาเริ่มต้นสำหรับ ข และ ค
    if (cat.includes("ประเภท ก")) {
        price = 3; // ราคาสำหรับ ก
    }

    const earn = w * price;

    db.ref('members/' + selectedMember.id).update({
        lastWeight: w,
        totalWeight: (selectedMember.totalWeight || 0) + w,
        totalEarned: (selectedMember.totalEarned || 0) + earn
    }).then(() => {
        return db.ref('history').push({
            memberId: selectedMember.id, memberName: selectedMember.name,
            weight: w, amount: earn, category: cat, type: 'SALE', timestamp: ts
        });
    }).then(() => {
        alert("✅ บันทึกยอดขายเรียบร้อย");
        wInput.value = "";
        cancelEntry();
    });
}

// วาดรายการสมาชิกหน้า Admin
function renderMembers() {
    const grid = document.getElementById('member-grid');
    const search = document.getElementById('memberSearch')?.value.toLowerCase() || "";
    if(!grid) return;
    grid.innerHTML = members.filter(m => m.name.toLowerCase().includes(search)).map(m => `
        <div class="data-card">
            <div><b style="font-size:16px;">${m.name}</b><br><small style="color:#7f8c8d;">ค้างชำระ: ฿${(m.totalEarned || 0).toLocaleString()}</small></div>
            <button onclick="openEntry('${m.id}')" class="btn-primary" style="width:auto; padding:10px 20px; font-size:13px;">+ บันทึกยอด</button>
        </div>
    `).join('');
}

// ระบบจ่ายเงิน
function showWithdrawPage() {
    showPage('admin-withdraw-page');
    const list = document.getElementById('withdraw-member-list');
    list.innerHTML = members.map(m => `
        <div class="data-card withdraw">
            <div><b>${m.name}</b><br><small style="color:#95a5a6;">สะสม: ${(m.totalWeight || 0).toFixed(2)} กก.</small></div>
            <div style="text-align:right;">
                <b style="color:${(m.totalEarned || 0) > 0 ? '#e74c3c' : '#bdc3c7'}; font-size:18px;">฿${(m.totalEarned || 0).toLocaleString()}</b><br>
                ${(m.totalEarned || 0) > 0 ? `<button onclick="clearMemberTotal('${m.id}')" style="background:#e74c3c; color:white; border:none; padding:8px 15px; border-radius:10px; margin-top:5px; cursor:pointer; font-size:12px;">จ่ายเงินสด</button>` : `<small style="color:#bdc3c7;">จ่ายแล้ว</small>`}
            </div>
        </div>
    `).join('');
}

function clearMemberTotal(id) {
    const m = members.find(x => x.id === id);
    if (!m || !confirm(`ยืนยันการจ่ายเงินให้คุณ ${m.name} ฿${m.totalEarned.toLocaleString()} ?`)) return;
    const ts = `${new Date().toLocaleDateString('th-TH')} ${new Date().toLocaleTimeString('th-TH', {hour:'2-digit', minute:'2-digit'})}`;
    const amountToWithdraw = m.totalEarned;
    db.ref('members/' + id).update({ totalWeight: 0, totalEarned: 0, lastWeight: 0 });
    db.ref('history').push({ memberId: id, memberName: m.name, weight: 0, amount: amountToWithdraw, type: 'WITHDRAW', timestamp: ts, category: 'ถอนเงินสด' });
    alert("🔴 บันทึกการจ่ายเงินสำเร็จ");
    showWithdrawPage();
}

// ประวัติลูกค้า (User)
function loadHistoryUser(id) {
    db.ref('history').orderByChild('memberId').equalTo(id).on('value', snap => {
        const data = snap.val();
        const list = document.getElementById('history-list-user');
        if(!list) return;
        if (!data) return list.innerHTML = `<p style="text-align:center; color:#95a5a6; margin-top:50px;">ยังไม่มีข้อมูลประวัติ</p>`;
        
        const arr = Object.values(data);
        list.innerHTML = arr.reverse().map(h => `
            <div class="data-card" style="border-left: 6px solid ${h.type==='WITHDRAW'?'#e74c3c':'#27ae60'}">
                <div>
                    <b style="color:${h.type==='WITHDRAW'?'#e74c3c':'#27ae60'}; font-size:15px;">
                        ${h.type==='WITHDRAW' ? '🔴 รับเงินสด' : '🟢 ' + h.category}
                    </b><br>
                    <small style="color:#95a5a6;">${h.timestamp}</small>
                </div>
                <div style="text-align:right;">
                    <b style="font-size:18px; color:${h.type==='WITHDRAW'?'#e74c3c':'#27ae60'};">
                        ${h.type==='WITHDRAW'?'-':'+'} ฿${(h.amount || 0).toLocaleString()}
                    </b><br>
                    ${h.weight > 0 ? `<small style="color:#95a5a6;">${h.weight.toFixed(2)} กก.</small>` : ''}
                </div>
            </div>
        `).join('');
    });
}

// --- [ จุดสำคัญ: รายงานแอดมิน (แก้ไขแล้ว) ] ---
function showAdminSummary() {
    showPage('admin-summary-page');
    db.ref('history').once('value', snap => {
        const data = snap.val();
        const tbody = document.getElementById('overall-summary-table');
        if (!data || !tbody) return;
        
        // 1. แปลงข้อมูลเป็น Array
        const allHistory = Object.values(data);

        // 2. กรองเฉพาะรายการขาย (SALE) เท่านั้น
        const salesOnly = allHistory.filter(h => h.type === 'SALE');

        // 3. สร้างตารางโดยแสดงแค่ 4 คอลัมน์ (เวลา, ชื่อ, ประเภท, กก.)
        tbody.innerHTML = salesOnly.reverse().map(h => `
            <tr>
                <td style="font-size:11px; color:#95a5a6;">${h.timestamp}</td>
                <td><b>${h.memberName}</b></td>
                <td><small>${h.category || '-'}</small></td>
                <td>${(h.weight || 0).toFixed(2)}</td>
            </tr>
        `).join('');
    });
}

// ส่งออก Word (จะส่งออกตามตารางที่เห็นบนหน้าจอเป๊ะๆ)
function exportToWord() {
    // ดึงตารางที่แสดงผลอยู่ ณ ขณะนั้น (ซึ่งถูกกรองและจัดรูปแบบแล้วจากฟังก์ชัน showAdminSummary)
    const table = document.getElementById("table-data-source").cloneNode(true);
    
    const date = new Date().toLocaleDateString('th-TH');
    const sourceHTML = `<html><head><meta charset='utf-8'></head><body><h2 style='text-align:center;'>รายงานประวัติการขายเศษผัก (${date})</h2>${table.outerHTML}</body></html>`;
    const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
    const link = document.createElement("a");
    link.href = source;
    link.download = `Report_Veggie_Scrap_${date}.doc`;
    link.click();
}

// ฟังก์ชันนำทางและทั่วไป
function checkLogin() {
    const u = document.getElementById('login-id').value.trim();
    const p = document.getElementById('login-password').value.trim();
    const m = members.find(x => x.name.replace(/\s+/g,'') === u.replace(/\s+/g,'') && String(x.id) === p);
    if(m) { currentUserId = m.id; updateUI(m); loadHistoryUser(m.id); showPage('report-page'); } else alert("❌ ข้อมูลไม่ถูกต้อง");
}
function adminLoginPrompt() { const p = prompt("รหัสผ่านผู้ดูแล:"); if (p === "1234") showPage('admin-page'); }
function updateUI(m) { document.getElementById('user-display-name').innerText = m.name; document.getElementById('user-display-balance').innerText = (m.totalEarned || 0).toLocaleString(); document.getElementById('user-display-weight').innerText = (m.totalWeight || 0).toFixed(2); }
function showPage(p) { document.querySelectorAll('section').forEach(s => s.style.display='none'); document.getElementById(p).style.display='block'; window.scrollTo(0,0); }
function openEntry(id) { selectedMember = members.find(m => m.id === id); document.getElementById('selected-name').innerText = selectedMember.name; document.getElementById('entry-form').style.display = 'flex'; }
function cancelEntry() { document.getElementById('entry-form').style.display = 'none'; }
function filterMembers() { renderMembers(); }
function showRegisterModal() { document.getElementById('quick-register').style.display = 'flex'; }
function hideRegisterModal() { document.getElementById('quick-register').style.display = 'none'; }
function handleRegister() {
    const i = document.getElementById('reg-id').value.trim(); const n = document.getElementById('reg-name').value.trim();
    if(i && n) { db.ref('members/'+i).set({id:i, name:n, totalWeight:0, totalEarned:0, lastWeight:0}); hideRegisterModal(); alert("ลงทะเบียนสำเร็จ"); }
}