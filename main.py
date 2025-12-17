from flask import Flask, jsonify, request, send_file
import pyodbc
from flask_cors import CORS
from datetime import datetime, date
import io


app = Flask(__name__)
CORS(app)

conn_str = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=localhost;"
    "DATABASE=hotel_booking;"
    "Trusted_Connection=yes;"
)

def get_connection():
    return pyodbc.connect(conn_str)

def validate_dates(check_in_str, check_out_str):

    if not check_in_str or not check_out_str:
        return False, "Выберите обе даты"

    try:
        check_in = datetime.strptime(check_in_str, '%Y-%m-%d').date()
        check_out = datetime.strptime(check_out_str, '%Y-%m-%d').date()
    except ValueError:
        return False, "Неверный формат даты"



    today = date.today()

    if check_in < today:
        return False, "Нельзя бронировать в прошлом"

    if check_out <= check_in:
        return False, "Дата выезда должна быть позже даты заезда"

    return True, None

@app.route('/upload_room_image', methods=['POST'])
def upload_room_image():
    try:
        room_type_id = request.form.get('room_type_id')
        file = request.files.get('image')

        if not room_type_id or not file:
            return jsonify({"error": "room_type_id или файл не указан"}), 400

        image_bytes = file.read()

        conn = get_connection()
        cur = conn.cursor()
        cur.execute("""
            UPDATE bulkin_room_types
            SET room_image=?
            WHERE room_type_id=?
        """, (image_bytes, room_type_id))

        conn.commit()
        conn.close()

        return jsonify({"success": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/availability', methods=['GET'])
def availability():
    from_date = request.args.get('from')
    to_date = request.args.get('to')

    valid, error = validate_dates(from_date, to_date)
    if not valid:
        return jsonify({"error": error}), 400


    try:
        conn = get_connection()
        cur = conn.cursor()
        cur.execute("""
            SELECT r.room_id, r.room_number, r.floor, rt.room_type_id, rt.type_name, rt.base_price, rt.room_image
            FROM bulkin_rooms r
            JOIN bulkin_room_types rt ON r.room_type_id = rt.room_type_id
            ORDER BY r.floor, r.room_number
        """)
        rooms = cur.fetchall()
        result = []
        for r in rooms:
            room_id = r.room_id
            cur.execute("""
                SELECT COUNT(*) FROM bulkin_bookings
                WHERE room_id=? AND booking_status='Подтверждено'
                  AND NOT (check_out_date<=? OR check_in_date>=?)
            """, (room_id, from_date, to_date))
            is_booked = cur.fetchone()[0] > 0
            status = 'Забронирован' if is_booked else 'Доступен'
            # Превью в base64
            preview = None
            if r.room_image:
                import base64
                preview = base64.b64encode(r.room_image).decode('utf-8')
            result.append({
                'room_id': room_id,
                'room_number': r.room_number,
                'floor': r.floor,
                'type_name': r.type_name,
                'status': status,
                'price': float(r.base_price),
                'preview': preview,
                'room_type_id': r.room_type_id
            })
        conn.close()
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/book', methods=['POST'])
def book_room():
    data = request.json
    try:
        room_id = data['room_id']
        guest_name = data['guest_name']
        guest_phone = data.get('guest_phone', '')
        guest_email = data.get('guest_email', '')
        category_id = data.get('category_id', 1)
        check_in = data['check_in']
        check_out = data['check_out']
        total_price = data['total_price']

        conn = get_connection()
        cur = conn.cursor()
        cur.execute("""
            SELECT COUNT(*) FROM bulkin_bookings
            WHERE room_id=? AND booking_status='Подтверждено'
              AND NOT (check_out_date<=? OR check_in_date>=?)
        """, (room_id, check_in, check_out))
        if cur.fetchone()[0] > 0:
            return jsonify({"error": "Комната уже забронирована на эти даты"}), 400

        cur.execute("""
            INSERT INTO bulkin_bookings
            (room_id, guest_name, guest_phone, guest_email, category_id,
             check_in_date, check_out_date, total_price)
            OUTPUT INSERTED.booking_id
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (room_id, guest_name, guest_phone, guest_email, category_id, check_in, check_out, total_price))
        booking_id = cur.fetchone()[0]
        conn.commit()
        conn.close()
        return jsonify({"success": True, "booking_id": booking_id})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Отмена бронирования
@app.route('/cancel', methods=['POST'])
def cancel_booking():
    data = request.json
    try:
        booking_id = data.get('booking_id')
        guest_email = data.get('guest_email')
        if not booking_id or not guest_email:
            return jsonify({"error": "Не указан booking_id или email"}), 400

        conn = get_connection()
        cur = conn.cursor()
        # Проверяем совпадение email
        cur.execute("""
            SELECT COUNT(*) FROM bulkin_bookings
            WHERE booking_id=? AND guest_email=? AND booking_status='Подтверждено'
        """, (booking_id, guest_email))
        if cur.fetchone()[0] == 0:
            conn.close()
            return jsonify({"error": "Бронирование не найдено или email не совпадает"}), 404

        # Обновляем статус
        cur.execute("""
            UPDATE bulkin_bookings SET booking_status='Отменено'
            WHERE booking_id=?
        """, (booking_id,))
        conn.commit()
        conn.close()
        return jsonify({"success": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
