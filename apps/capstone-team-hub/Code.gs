/**
 * Capstone Team Hub - Backend (Google Apps Script Container-bound)
 * ผูกกับ Google Sheet เพื่อเก็บข้อมูลศูนย์กลางทีมทำโปรเจกต์จบ
 * และใช้ Google Drive API (DriveApp) สำหรับอัปโหลดไฟล์แนบ
 */

const CONFIG = {
  SHEET_NAME: 'TeamData',
  DRIVE_FOLDER_NAME: 'Capstone Team Files',
  MAX_FILE_SIZE_BYTES: 15 * 1024 * 1024, // 15 MB
  LOCK_TIMEOUT_MS: 20000,
  UPLOAD_LOCK_TIMEOUT_MS: 25000,
  HEADERS: [
    'ID',
    'หัวข้อ',
    'หมวดหมู่',
    'ฝ่าย / โมดูล',
    'เนื้อหา / ลิงก์ / ค่า',
    'หมายเหตุ',
    'ซ่อนค่า',
    'ผู้บันทึก',
    'สร้างเมื่อ',
    'อัปเดตล่าสุด',
    'ลำดับ'
  ]
};

const COL = {
  ID: 0,
  TITLE: 1,
  CATEGORY: 2,
  MODULE: 3,
  CONTENT: 4,
  NOTES: 5,
  IS_SECRET: 6,
  UPDATED_BY: 7,
  CREATED_AT: 8,
  UPDATED_AT: 9,
  SORT_ORDER: 10
};

/**
 * Entry point สำหรับ Web App
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Capstone Team Hub')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * เพิ่มเมนูเปิดลิงก์หรือเตรียมชีตใน Google Sheet (Optional helper สำหรับเจ้าของไฟล์)
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Capstone Team Hub')
      .addItem('ตรวจสอบ / สร้างชีต TeamData', 'initializeTeamDataSheet')
      .addToUi();
  } catch (err) {
    // ข้ามหากถูกเรียกในบริบทที่ไม่มี UI
  }
}

/**
 * ฟังก์ชันช่วยเตรียมชีต TeamData ด้วยตนเองจากเมนูใน Google Sheet
 */
function initializeTeamDataSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getOrInitSheetWithLock_(ss);
}

/**
 * ดึงรายการทั้งหมดจากชีต TeamData
 * แปลงค่า Date เป็น ISO String ก่อนส่งกลับผ่าน google.script.run
 */
function getItems() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheetReady_(ss);
  const items = readAllItems_(sheet);

  return {
    ok: true,
    items: items,
    sheetName: CONFIG.SHEET_NAME,
    sheetUrl: ss.getUrl(),
    folderName: CONFIG.DRIVE_FOLDER_NAME,
    userEmail: getSafeActiveUserEmail_(),
    serverTime: new Date().toISOString()
  };
}

/**
 * เพิ่มข้อมูลรายการใหม่ลงชีต TeamData (ใช้ LockService ป้องกันข้อมูลชนกัน)
 */
function addItem(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('ข้อมูลที่ส่งมาไม่ถูกต้อง');
  }

  const content = String(payload.content || '').trim();
  if (!content) {
    throw new Error('กรุณากรอกเนื้อหา ลิงก์ หรือค่าที่ต้องการบันทึก');
  }

  const category = String(payload.category || 'ข้อความด่วน').trim() || 'ข้อความด่วน';
  const moduleName = String(payload.module || 'General').trim() || 'General';
  const rawTitle = String(payload.title || '').trim();
  const title = rawTitle || buildDefaultTitle_(category);
  const notes = String(payload.notes || '').trim();
  const isSecret = parseBoolean_(payload.isSecret);
  const updatedBy = resolveActorName_(payload.updatedBy);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_TIMEOUT_MS)) {
    throw new Error('ระบบกำลังบันทึกข้อมูลจากสมาชิกคนอื่น กรุณาลองใหม่อีกครั้ง');
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrInitSheet_(ss);
    ensureOrderColumnHeader_(sheet);
    const sortOrder = prepareTopSortOrder_(sheet);
    const now = new Date();
    const id = Utilities.getUuid();

    const rowValues = [
      id,
      title,
      category,
      moduleName,
      content,
      notes,
      isSecret,
      updatedBy,
      now,
      now,
      sortOrder
    ];

    const targetRow = sheet.getLastRow() + 1;
    writeFormattedRow_(sheet, targetRow, rowValues);
    SpreadsheetApp.flush();

    const items = readAllItems_(sheet);
    const createdItem = items.find(function (item) {
      return item.id === id;
    }) || rowToObject_(rowValues, targetRow);

    return {
      ok: true,
      item: createdItem,
      items: items,
      serverTime: new Date().toISOString()
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * แก้ไขรายการเดิมตาม ID (ใช้ LockService ป้องกันข้อมูลชนกัน)
 */
function updateItem(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('ข้อมูลที่ส่งมาไม่ถูกต้อง');
  }

  const targetId = String(payload.id || '').trim();
  if (!targetId) {
    throw new Error('ไม่พบรหัสรายการที่ต้องการแก้ไข');
  }

  const content = String(payload.content || '').trim();
  if (!content) {
    throw new Error('กรุณากรอกเนื้อหา ลิงก์ หรือค่าที่ต้องการบันทึก');
  }

  const category = String(payload.category || 'ข้อความด่วน').trim() || 'ข้อความด่วน';
  const moduleName = String(payload.module || 'General').trim() || 'General';
  const rawTitle = String(payload.title || '').trim();
  const title = rawTitle || buildDefaultTitle_(category);
  const notes = String(payload.notes || '').trim();
  const isSecret = parseBoolean_(payload.isSecret);
  const updatedBy = resolveActorName_(payload.updatedBy);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_TIMEOUT_MS)) {
    throw new Error('ระบบกำลังบันทึกข้อมูลจากสมาชิกคนอื่น กรุณาลองใหม่อีกครั้ง');
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrInitSheet_(ss);
    const found = findRowById_(sheet, targetId);

    if (!found) {
      throw new Error('ไม่พบรายการนี้ในชีต (อาจถูกลบโดยสมาชิกคนอื่นแล้ว)');
    }

    const existingId = String(found.values[COL.ID] || '').trim() || Utilities.getUuid();
    const existingCreatedAt = found.values[COL.CREATED_AT] instanceof Date
      ? found.values[COL.CREATED_AT]
      : (found.values[COL.CREATED_AT] || new Date());
    const existingSortOrder = parseSortOrder_(found.values[COL.SORT_ORDER]);
    const now = new Date();

    ensureOrderColumnHeader_(sheet);

    const updatedRow = [
      existingId,
      title,
      category,
      moduleName,
      content,
      notes,
      isSecret,
      updatedBy,
      existingCreatedAt,
      now,
      existingSortOrder !== null ? existingSortOrder : (found.rowIndex - 1)
    ];

    writeFormattedRow_(sheet, found.rowIndex, updatedRow);
    SpreadsheetApp.flush();

    const items = readAllItems_(sheet);
    const updatedItem = items.find(function (item) {
      return item.id === existingId;
    }) || rowToObject_(updatedRow, found.rowIndex);

    return {
      ok: true,
      item: updatedItem,
      items: items,
      serverTime: new Date().toISOString()
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ลบรายการออกจากชีตตาม ID (ใช้ LockService ป้องกันข้อมูลชนกัน)
 */
function deleteItem(id) {
  const targetId = String(id || '').trim();
  if (!targetId) {
    throw new Error('ไม่พบรหัสรายการที่ต้องการลบ');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_TIMEOUT_MS)) {
    throw new Error('ระบบกำลังบันทึกข้อมูลจากสมาชิกคนอื่น กรุณาลองใหม่อีกครั้ง');
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrInitSheet_(ss);
    const found = findRowById_(sheet, targetId);

    if (!found) {
      throw new Error('ไม่พบรายการที่ต้องการลบ (อาจถูกลบไปแล้ว)');
    }

    sheet.deleteRow(found.rowIndex);
    SpreadsheetApp.flush();

    const items = readAllItems_(sheet);
    return {
      ok: true,
      deletedId: targetId,
      items: items,
      serverTime: new Date().toISOString()
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * อัปโหลดไฟล์เข้า Google Drive ในโฟลเดอร์ "Capstone Team Files" ข้างไฟล์ Google Sheet
 * ตั้งค่าสิทธิ์การเข้าถึงผ่านลิงก์ (ครอบ try/catch เผื่อ Workspace จำกัดสิทธิ์)
 * แล้วบันทึกลิงก์ลงชีตในหมวด "ไฟล์แนบ" (ใช้ LockService ป้องกันข้อมูลชนกัน)
 */
function uploadFileAndAddItem(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('ข้อมูลไฟล์ไม่ถูกต้อง');
  }

  const fileName = String(payload.fileName || '').trim();
  const base64Data = String(payload.base64Data || '').trim();
  const mimeType = String(payload.mimeType || '').trim() || 'application/octet-stream';

  if (!fileName || !base64Data) {
    throw new Error('ไม่พบข้อมูลไฟล์สำหรับอัปโหลด');
  }

  const pureBase64 = (base64Data.indexOf('base64,') !== -1
    ? base64Data.split('base64,').pop()
    : base64Data).replace(/\s+/g, '');

  const decodedBytes = Utilities.base64Decode(pureBase64);
  if (decodedBytes.length > CONFIG.MAX_FILE_SIZE_BYTES) {
    throw new Error('ขนาดไฟล์เกินขีดจำกัด 15 MB');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.UPLOAD_LOCK_TIMEOUT_MS)) {
    throw new Error('ระบบกำลังอัปโหลดหรือบันทึกข้อมูลจากสมาชิกคนอื่น กรุณาลองใหม่อีกครั้ง');
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrInitSheet_(ss);
    const uploadFolder = getOrCreateUploadFolder_(ss);

    const blob = Utilities.newBlob(decodedBytes, mimeType, fileName);
    const uploadedFile = uploadFolder.createFile(blob);

    let permissionWarning = '';
    try {
      uploadedFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (publicErr) {
      try {
        uploadedFile.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
        permissionWarning = 'Workspace จำกัดการแชร์สาธารณะ จึงตั้งสิทธิ์เป็นเฉพาะคนในองค์กรแทน';
      } catch (domainErr) {
        permissionWarning = 'อัปโหลดไฟล์สำเร็จ แต่ Workspace จำกัดสิทธิ์จึงไม่สามารถเปิดลิงก์สาธารณะอัตโนมัติได้';
      }
    }

    const fileUrl = uploadedFile.getUrl();
    const folderUrl = uploadFolder.getUrl();
    const fileSizeLabel = formatBytesServer_(decodedBytes.length);

    const title = String(payload.title || '').trim() || fileName;
    const moduleName = String(payload.module || 'General').trim() || 'General';
    const userNotes = String(payload.notes || '').trim();
    const fileMetaNote = 'ไฟล์: ' + fileName + ' (' + fileSizeLabel + ')';
    const combinedNotes = userNotes ? userNotes + ' | ' + fileMetaNote : fileMetaNote;
    const updatedBy = resolveActorName_(payload.updatedBy);

    const now = new Date();
    const id = Utilities.getUuid();
    ensureOrderColumnHeader_(sheet);
    const sortOrder = prepareTopSortOrder_(sheet);

    const rowValues = [
      id,
      title,
      'ไฟล์แนบ',
      moduleName,
      fileUrl,
      combinedNotes,
      false,
      updatedBy,
      now,
      now,
      sortOrder
    ];

    const targetRow = sheet.getLastRow() + 1;
    writeFormattedRow_(sheet, targetRow, rowValues);
    SpreadsheetApp.flush();

    const items = readAllItems_(sheet);
    const createdItem = items.find(function (item) {
      return item.id === id;
    }) || rowToObject_(rowValues, targetRow);

    return {
      ok: true,
      item: createdItem,
      items: items,
      fileUrl: fileUrl,
      folderUrl: folderUrl,
      warning: permissionWarning,
      serverTime: new Date().toISOString()
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * บันทึกลำดับการแสดงผลของกล่องข้อมูลลงคอลัมน์ "ลำดับ" (ใช้ LockService ป้องกันข้อมูลชนกัน)
 */
function reorderItems(orderedIds) {
  if (!Array.isArray(orderedIds)) {
    throw new Error('ข้อมูลลำดับรายการไม่ถูกต้อง');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_TIMEOUT_MS)) {
    throw new Error('ระบบกำลังบันทึกข้อมูลจากสมาชิกคนอื่น กรุณาลองใหม่อีกครั้ง');
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrInitSheet_(ss);
    ensureOrderColumnHeader_(sheet);

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return {
        ok: true,
        items: [],
        serverTime: new Date().toISOString()
      };
    }

    const numRows = lastRow - 1;
    const rankMap = Object.create(null);
    var rankCounter = 0;
    for (var i = 0; i < orderedIds.length; i++) {
      var cleanId = String(orderedIds[i] || '').trim();
      if (cleanId && !Object.prototype.hasOwnProperty.call(rankMap, cleanId)) {
        rankCounter += 1;
        rankMap[cleanId] = rankCounter;
      }
    }

    const colCount = Math.min(CONFIG.HEADERS.length, Math.max(10, sheet.getLastColumn()));
    const values = sheet.getRange(2, 1, numRows, colCount).getValues();
    const orderColumn = [];
    var extraCounter = rankCounter;

    for (var r = 0; r < values.length; r++) {
      var rowNumber = r + 2;
      var rawId = String(normalizeCellValue_(values[r][COL.ID]) || '').trim() || ('__ROW_' + rowNumber);
      if (Object.prototype.hasOwnProperty.call(rankMap, rawId)) {
        orderColumn.push([rankMap[rawId]]);
      } else {
        extraCounter += 1;
        orderColumn.push([extraCounter]);
      }
    }

    const orderRange = sheet.getRange(2, COL.SORT_ORDER + 1, numRows, 1);
    orderRange.setNumberFormat('0');
    orderRange.setValues(orderColumn);
    SpreadsheetApp.flush();

    return {
      ok: true,
      items: readAllItems_(sheet),
      serverTime: new Date().toISOString()
    };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * Internal Helper Functions
 * ========================================================================== */

/**
 * ตรวจสอบว่ามีชีต TeamData แล้วหรือยัง หากยังไม่มีให้ล็อกแล้วสร้างพร้อมข้อมูลตัวอย่าง
 */
function ensureSheetReady_(ss) {
  const existing = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (existing && existing.getLastRow() >= 1) {
    return existing;
  }
  return getOrInitSheetWithLock_(ss);
}

/**
 * ขอ Lock ก่อนสร้างชีตใหม่เพื่อป้องกันการสร้างซ้ำพร้อมกัน
 */
function getOrInitSheetWithLock_(ss) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_TIMEOUT_MS)) {
    throw new Error('ระบบกำลังเริ่มต้นข้อมูลครั้งแรก กรุณารีเฟรชอีกครั้ง');
  }
  try {
    return getOrInitSheet_(ss);
  } finally {
    lock.releaseLock();
  }
}

/**
 * สร้างชีต TeamData, หัวตาราง และข้อมูลตัวอย่างเริ่มต้นเมื่อเปิดใช้งานครั้งแรก
 * (ต้องเรียกภายในบริบทที่มี Lock หรือหลังตรวจสอบแล้ว)
 */
function getOrInitSheet_(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  let isNewOrEmpty = false;

  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
    isNewOrEmpty = true;
  } else if (sheet.getLastRow() === 0) {
    isNewOrEmpty = true;
  }

  if (isNewOrEmpty) {
    const headerRange = sheet.getRange(1, 1, 1, CONFIG.HEADERS.length);
    headerRange.setValues([CONFIG.HEADERS]);
    headerRange
      .setFontWeight('bold')
      .setBackground('#1E293B')
      .setFontColor('#FFFFFF')
      .setVerticalAlignment('middle');

    sheet.setFrozenRows(1);
    sheet.setRowHeight(1, 34);

    // ตั้งความกว้างคอลัมน์ให้อ่านง่ายใน Google Sheet
    const colWidths = [130, 240, 130, 140, 360, 240, 90, 140, 160, 160, 90];
    colWidths.forEach(function (width, idx) {
      sheet.setColumnWidth(idx + 1, width);
    });

    seedSampleData_(sheet);
    SpreadsheetApp.flush();
  }

  return sheet;
}

/**
 * เพิ่มข้อมูลตัวอย่างเริ่มต้นเพื่อให้ทีมเห็นรูปแบบการใช้งานครบทุกประเภท
 */
function seedSampleData_(sheet) {
  const now = new Date();
  const sampleRows = [
    [
      Utilities.getUuid(),
      'GitHub Repository หลักของโปรเจกต์',
      'ลิงก์สำคัญ',
      'General',
      'https://github.com/your-team/capstone-project',
      'คลังโค้ดหลักของทีม (แก้ลิงก์เป็น Repository จริงของทีมได้เลย)',
      false,
      'System Template',
      now,
      now,
      1
    ],
    [
      Utilities.getUuid(),
      'Figma UI Prototype & Design System',
      'ลิงก์สำคัญ',
      'Frontend',
      'https://www.figma.com/',
      'ไฟล์ออกแบบหน้าจอ Flow การใช้งานและ Component ของระบบ',
      false,
      'System Template',
      now,
      now,
      2
    ],
    [
      Utilities.getUuid(),
      'แบบฟอร์มส่ง Progress & นัดอาจารย์ที่ปรึกษา',
      'ลิงก์สำคัญ',
      'Docs & Report',
      'https://docs.google.com/forms/',
      'ใช้สำหรับกรอกสรุปความคืบหน้าก่อนเข้าพบอาจารย์ประจำสัปดาห์',
      false,
      'System Template',
      now,
      now,
      3
    ],
    [
      Utilities.getUuid(),
      'ตัวอย่าง .env / Database Credentials (Dev)',
      'Key / Token',
      'Backend',
      'DATABASE_URL=postgresql://dev_user:replace_me@localhost:5432/capstone\nJWT_SECRET=demo_secret_replace_before_deploy',
      'ตัวอย่างการเก็บ Key/Token ระบบจะซ่อนค่าเป็น •••••• อัตโนมัติ',
      true,
      'System Template',
      now,
      now,
      4
    ],
    [
      Utilities.getUuid(),
      'Checklist เตรียม Demo & คำสั่งรัน Pipeline',
      'ข้อความด่วน',
      'AI / Data',
      '1. อัปเดตโค้ดล่าสุด: git pull origin main\n2. ตรวจสอบไฟล์ .env ให้ครบทุกตัวแปร\n3. ทดสอบรัน Evaluation Script บนชุดข้อมูลทดสอบ\n4. สรุปตารางผลลัพธ์ลงรายงานบทที่ 4',
      'กด "ขยายอ่านเต็มจอ" หรือ "คัดลอกทั้งหมด" จากการ์ดได้ทันที',
      false,
      'System Template',
      now,
      now,
      5
    ],
    [
      Utilities.getUuid(),
      'ตัวอย่างลิงก์ไฟล์สเปค & Pinout (Hardware / IoT)',
      'ไฟล์แนบ',
      'Hardware / IoT',
      'https://drive.google.com/',
      'เมื่อกด "เพิ่มไฟล์" ไฟล์จะถูกอัปโหลดเข้าโฟลเดอร์ Capstone Team Files และบันทึกลิงก์อัตโนมัติ',
      false,
      'System Template',
      now,
      now,
      6
    ]
  ];

  const startRow = 2;
  // ตั้งรูปแบบ Plain Text ให้คอลัมน์ข้อความเพื่อป้องกัน Sheets ตีความเป็นสูตร
  sheet.getRange(startRow, 1, sampleRows.length, 6).setNumberFormat('@');
  sheet.getRange(startRow, 8, sampleRows.length, 1).setNumberFormat('@');
  sheet.getRange(startRow, 9, sampleRows.length, 2).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.getRange(startRow, 11, sampleRows.length, 1).setNumberFormat('0');
  sheet.getRange(startRow, 1, sampleRows.length, CONFIG.HEADERS.length).setValues(sampleRows);
}

/**
 * เขียนข้อมูล 1 แถวลงชีต โดยตั้งค่า Plain Text ล่วงหน้าในคอลัมน์ข้อความ
 * ป้องกันกรณีค่าขึ้นต้นด้วย =, +, - แล้ว Google Sheet ตีความเป็นสูตร (#ERROR!)
 */
function writeFormattedRow_(sheet, rowIndex, rowValues) {
  sheet.getRange(rowIndex, 1, 1, 6).setNumberFormat('@');
  sheet.getRange(rowIndex, 8, 1, 1).setNumberFormat('@');
  sheet.getRange(rowIndex, 9, 1, 2).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.getRange(rowIndex, 11, 1, 1).setNumberFormat('0');
  sheet.getRange(rowIndex, 1, 1, CONFIG.HEADERS.length).setValues([rowValues]);
}

/**
 * อ่านข้อมูลทั้งหมดจากชีต TeamData และแปลง Date เป็น ISO String
 */
function readAllItems_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return [];
  }

  const numRows = lastRow - 1;
  const colCount = Math.min(CONFIG.HEADERS.length, Math.max(10, sheet.getLastColumn()));
  const values = sheet.getRange(2, 1, numRows, colCount).getValues();
  const items = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var rowNumber = i + 2;

    var hasAnyValue = row.some(function (cell) {
      return cell !== '' && cell !== null && cell !== undefined;
    });
    if (!hasAnyValue) {
      continue;
    }

    items.push(rowToObject_(row, rowNumber));
  }

  // เรียงตามลำดับที่จัดไว้ก่อน หากยังไม่มีลำดับให้เรียงตามอัปเดตล่าสุดขึ้นก่อน
  items.sort(function (a, b) {
    var hasA = typeof a.sortOrder === 'number' && !isNaN(a.sortOrder);
    var hasB = typeof b.sortOrder === 'number' && !isNaN(b.sortOrder);
    if (hasA && hasB && a.sortOrder !== b.sortOrder) {
      return a.sortOrder - b.sortOrder;
    }
    if (hasA !== hasB) {
      return hasA ? -1 : 1;
    }
    var timeA = Date.parse(a.updatedAt || a.createdAt || '') || 0;
    var timeB = Date.parse(b.updatedAt || b.createdAt || '') || 0;
    return timeB - timeA;
  });

  return items;
}

/**
 * แปลงข้อมูลแถวจาก Google Sheet เป็น Plain Object ที่ปลอดภัยสำหรับ google.script.run
 */
function rowToObject_(row, rowNumber) {
  var rawId = normalizeCellValue_(row[COL.ID]);
  var id = String(rawId || '').trim() || ('__ROW_' + rowNumber);
  var category = String(normalizeCellValue_(row[COL.CATEGORY]) || 'ข้อความด่วน').trim();
  var isSecretRaw = row[COL.IS_SECRET];
  var isSecret = (isSecretRaw === '' || isSecretRaw === null || isSecretRaw === undefined)
    ? (category === 'Key / Token')
    : parseBoolean_(isSecretRaw);

  return {
    id: id,
    title: String(normalizeCellValue_(row[COL.TITLE]) || ''),
    category: category,
    module: String(normalizeCellValue_(row[COL.MODULE]) || 'General').trim() || 'General',
    content: String(normalizeCellValue_(row[COL.CONTENT]) || ''),
    notes: String(normalizeCellValue_(row[COL.NOTES]) || ''),
    isSecret: isSecret,
    updatedBy: String(normalizeCellValue_(row[COL.UPDATED_BY]) || ''),
    createdAt: toIsoString_(row[COL.CREATED_AT]),
    updatedAt: toIsoString_(row[COL.UPDATED_AT]),
    sortOrder: parseSortOrder_(row[COL.SORT_ORDER])
  };
}

/**
 * แปลงค่าทุกชนิดให้ไม่มี Date object หลุดออกไปผ่าน google.script.run
 */
function normalizeCellValue_(val) {
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? '' : val.toISOString();
  }
  if (val === null || val === undefined) {
    return '';
  }
  return val;
}

/**
 * แปลง Date หรือสตริงวันที่เป็น ISO String
 */
function toIsoString_(val) {
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? '' : val.toISOString();
  }
  if (val === null || val === undefined || val === '') {
    return '';
  }
  var str = String(val).trim();
  var parsed = Date.parse(str);
  if (!isNaN(parsed) && /^\d{4}-\d{2}-\d{2}/.test(str)) {
    return new Date(parsed).toISOString();
  }
  return str;
}

/**
 * ค้นหาหมายเลขแถวในชีตจาก id (รองรับ __ROW_N สำหรับแถวที่เพิ่มตรงใน Google Sheet)
 */
function findRowById_(sheet, targetId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return null;
  }

  var colCount = Math.min(CONFIG.HEADERS.length, Math.max(10, sheet.getLastColumn()));
  var values = sheet.getRange(2, 1, lastRow - 1, colCount).getValues();
  for (var i = 0; i < values.length; i++) {
    var rowId = String(values[i][COL.ID] || '').trim();
    if (rowId === targetId) {
      return { rowIndex: i + 2, values: values[i] };
    }
  }

  if (targetId.indexOf('__ROW_') === 0) {
    var parsedRow = parseInt(targetId.replace('__ROW_', ''), 10);
    if (!isNaN(parsedRow) && parsedRow >= 2 && parsedRow <= lastRow) {
      return {
        rowIndex: parsedRow,
        values: values[parsedRow - 2]
      };
    }
  }

  return null;
}

/**
 * หาหรือสร้างโฟลเดอร์ "Capstone Team Files" ไว้ในโฟลเดอร์เดียวกับไฟล์ Google Sheet
 */
function getOrCreateUploadFolder_(ss) {
  var parentFolder = null;
  try {
    var ssFile = DriveApp.getFileById(ss.getId());
    var parents = ssFile.getParents();
    parentFolder = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  } catch (err) {
    parentFolder = DriveApp.getRootFolder();
  }

  var folders = parentFolder.getFoldersByName(CONFIG.DRIVE_FOLDER_NAME);
  while (folders.hasNext()) {
    var folder = folders.next();
    if (!folder.isTrashed()) {
      return folder;
    }
  }

  return parentFolder.createFolder(CONFIG.DRIVE_FOLDER_NAME);
}

/**
 * ตั้งชื่ออัตโนมัติพร้อมเวลาหากผู้ใช้ไม่ได้กรอกหัวข้อ (เช่น แปะข้อความด่วน)
 */
function buildDefaultTitle_(category) {
  var tz = Session.getScriptTimeZone() || 'Asia/Bangkok';
  var timestamp = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm');
  if (category === 'ข้อความด่วน') {
    return 'โน้ตด่วน (' + timestamp + ')';
  }
  return (category || 'รายการ') + ' (' + timestamp + ')';
}

/**
 * แปลงค่า Boolean จากทั้ง Checkbox ใน Sheet และค่าจาก Client
 */
function parseBoolean_(val) {
  if (typeof val === 'boolean') {
    return val;
  }
  var normalized = String(val || '').trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'ใช่';
}

/**
 * ดึงอีเมลผู้ใช้ปัจจุบันอย่างปลอดภัย (ไม่ error หากไม่มีสิทธิ์หรือ deploy แบบ Anyone)
 */
function getSafeActiveUserEmail_() {
  try {
    return Session.getActiveUser().getEmail() || '';
  } catch (err) {
    return '';
  }
}

/**
 * ระบุชื่อผู้บันทึกล่าสุด
 */
function resolveActorName_(providedName) {
  var clean = String(providedName || '').trim();
  if (clean) {
    return clean;
  }
  var email = getSafeActiveUserEmail_();
  return email || 'สมาชิกทีม';
}

/**
 * แปลงขนาดไฟล์เป็นข้อความอ่านง่ายสำหรับบันทึกในหมายเหตุ
 */
function formatBytesServer_(bytes) {
  if (bytes < 1024) {
    return bytes + ' B';
  }
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1) + ' KB';
  }
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

/**
 * ตรวจสอบและเพิ่มหัวคอลัมน์ "ลำดับ" (K1) ให้ชีตเดิมที่อาจมีแค่ 10 คอลัมน์
 */
function ensureOrderColumnHeader_(sheet) {
  if (sheet.getLastColumn() < CONFIG.HEADERS.length) {
    var headerCell = sheet.getRange(1, COL.SORT_ORDER + 1);
    headerCell.setValue(CONFIG.HEADERS[COL.SORT_ORDER]);
    headerCell
      .setFontWeight('bold')
      .setBackground('#1E293B')
      .setFontColor('#FFFFFF')
      .setVerticalAlignment('middle');
    sheet.setColumnWidth(COL.SORT_ORDER + 1, 90);
  }
}

/**
 * เตรียมลำดับ 1 ให้รายการใหม่ที่เพิ่มเข้ามา และเลื่อนลำดับรายการเดิมลง +1 อย่างเป็นระเบียบ
 */
function prepareTopSortOrder_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return 1;
  }

  var numRows = lastRow - 1;
  var orderRange = sheet.getRange(2, COL.SORT_ORDER + 1, numRows, 1);
  var existingValues = orderRange.getValues();
  var updatedValues = [];

  for (var i = 0; i < existingValues.length; i++) {
    var parsed = parseSortOrder_(existingValues[i][0]);
    updatedValues.push([parsed !== null ? parsed + 1 : i + 2]);
  }

  orderRange.setNumberFormat('0');
  orderRange.setValues(updatedValues);
  return 1;
}

/**
 * แปลงค่าลำดับจากชีตเป็นตัวเลข (หรือ null หากยังไม่ได้กำหนด)
 */
function parseSortOrder_(val) {
  if (val === '' || val === null || val === undefined) {
    return null;
  }
  var num = Number(val);
  if (!isNaN(num) && isFinite(num)) {
    return num;
  }
  return null;
}
