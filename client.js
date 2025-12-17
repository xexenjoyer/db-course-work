const API = 'http://127.0.0.1:5000';

let roomsData = [];
let selectedRoom = null;
let currentRoomTypeId = null;

const bookModal = document.getElementById('bookModal');
const cancelModal = document.getElementById('cancelModal');
const imageInput = document.getElementById('imageInput');

document.getElementById('checkBtn').addEventListener('click', loadAvailability);
document.getElementById('bookBtn').addEventListener('click', showBookModal);
document.getElementById('cancelOpenBtn').addEventListener('click', () => {
  cancelModal.style.display = 'flex';
});
document.getElementById('confirmBook').addEventListener('click', confirmBooking);
document.getElementById('confirmCancel').addEventListener('click', confirmCancel);

/* =======================
   Загрузка статусов
   ======================= */
function loadAvailability() {
  const from = document.getElementById('fromDate').value;
  const to = document.getElementById('toDate').value;
  const tbody = document.querySelector('#roomsTable tbody');

  tbody.innerHTML = '<tr><td colspan="6">Загрузка...</td></tr>';

  fetch(`${API}/availability?from=${from}&to=${to}`)
    .then(r => r.json())
    .then(data => {
      if (data.error) {
        tbody.innerHTML = `<tr><td colspan="6">${data.error}</td></tr>`;
        return;
      }

      roomsData = data;
      tbody.innerHTML = '';

      data.forEach(r => {
        const tr = document.createElement('tr');

        const imgCell = `
          <div class="photo-cell">
            ${
              r.preview
                ? `<img class="photo-preview" src="data:image/png;base64,${r.preview}">`
                : `<div class="photo-placeholder"></div>`
            }
            <button class="photo-btn" data-type="${r.room_type_id}">📷</button>
          </div>
        `;


        tr.innerHTML = `
          <td>${imgCell}</td>
          <td>${r.room_number}</td>
          <td>${r.type_name}</td>
          <td>${r.floor}</td>
          <td>${r.price.toFixed(2)}</td>
          <td class="status ${r.status}">${r.status}</td>
        `;

        tr.addEventListener('click', () => {
          document.querySelectorAll('#roomsTable tr').forEach(row =>
            row.classList.remove('selected')
          );
          tr.classList.add('selected');
          selectedRoom = r;
        });

        tbody.appendChild(tr);
      });
    })
    .catch(err => {
      tbody.innerHTML = `<tr><td colspan="6">Ошибка: ${err}</td></tr>`;
    });
}

/* =======================
   Загрузка фото
   ======================= */
document.addEventListener('click', e => {
  if (e.target.classList.contains('photo-btn')) {
    currentRoomTypeId = e.target.dataset.type;
    imageInput.click();
  }
});

imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  if (!file || !currentRoomTypeId) return;

  const formData = new FormData();
  formData.append('room_type_id', currentRoomTypeId);
  formData.append('image', file);

  fetch(`${API}/upload_room_image`, {
    method: 'POST',
    body: formData
  })
    .then(r => r.json())
    .then(data => {
      if (data.error) {
        alert('Ошибка: ' + data.error);
        return;
      }
      alert('Фото успешно обновлено');
      loadAvailability();
    });

  imageInput.value = '';
});

/* =======================
   Бронирование
   ======================= */
function showBookModal() {
  if (!selectedRoom) {
    alert('Выберите номер');
    return;
  }

  const from = document.getElementById('fromDate').value;
  const to = document.getElementById('toDate').value;
  const nights = (new Date(to) - new Date(from)) / (1000 * 3600 * 24);

  document.getElementById('modalRoom').textContent = selectedRoom.room_number;
  document.getElementById('totalPrice').textContent =
    (selectedRoom.price * nights).toFixed(2);

  bookModal.style.display = 'flex';
}

function confirmBooking() {
  const from = document.getElementById('fromDate').value;
  const to = document.getElementById('toDate').value;
  const guestName = document.getElementById('guestName').value;
  const guestPhone = document.getElementById('guestPhone').value;
  const guestEmail = document.getElementById('guestEmail').value;

  const nights = (new Date(to) - new Date(from)) / (1000 * 3600 * 24);
  const totalPrice = selectedRoom.price * nights;

  if (!guestName) {
    alert('Введите имя');
    return;
  }

  fetch(`${API}/book`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      room_id: selectedRoom.room_id,
      guest_name: guestName,
      guest_phone: guestPhone,
      guest_email: guestEmail,
      check_in: from,
      check_out: to,
      total_price: totalPrice
    })
  })
    .then(r => r.json())
    .then(data => {
      if (data.error) {
        alert('Ошибка: ' + data.error);
        return;
      }
      alert(`Бронирование успешно! Номер: ${data.booking_id}`);
      bookModal.style.display = 'none';
      loadAvailability();
    });
}

/* =======================
   Отмена бронирования
   ======================= */
function confirmCancel() {
  const bookingId = document.getElementById('cancelBookingId').value;
  const email = document.getElementById('cancelEmail').value;

  if (!bookingId || !email) {
    alert('Введите booking_id и email');
    return;
  }

  fetch(`${API}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      booking_id: bookingId,
      guest_email: email
    })
  })
    .then(r => r.json())
    .then(data => {
      if (data.error) {
        alert('Ошибка: ' + data.error);
        return;
      }
      alert('Бронирование отменено');
      cancelModal.style.display = 'none';
      loadAvailability();
    });
}

/* =======================
   Закрытие модалок
   ======================= */
window.addEventListener('click', e => {
  if (e.target === bookModal) bookModal.style.display = 'none';
  if (e.target === cancelModal) cancelModal.style.display = 'none';
});
