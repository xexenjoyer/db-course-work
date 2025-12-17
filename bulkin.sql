USE hotel_booking;

-- Справочная таблица 1: RoomTypes (Типы номеров)
CREATE TABLE bulkin_room_types (
    room_type_id INT PRIMARY KEY IDENTITY(1, 1),
    type_name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(200),
    base_price DECIMAL(10,2) NOT NULL,
    max_occupancy INT NOT NULL,
    room_image VARBINARY(MAX),
    CHECK (base_price >= 0),
    CHECK (max_occupancy > 0)
);

-- Справочная таблица 2: GuestCategories (Категории гостей)
CREATE TABLE bulkin_guest_categories (
    category_id INT PRIMARY KEY IDENTITY(1, 1),
    category_name VARCHAR(50) NOT NULL UNIQUE,
    discount_percent DECIMAL(5,2) DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
    description VARCHAR(200)
);

-- Главная таблица: Rooms (Номера)
CREATE TABLE bulkin_rooms (
    room_id INT PRIMARY KEY IDENTITY(1, 1),
    room_number VARCHAR(10) NOT NULL UNIQUE,
    floor INT NOT NULL CHECK (floor >= 0),
    room_type_id INT NOT NULL,
    description TEXT,

    FOREIGN KEY (room_type_id) REFERENCES bulkin_room_types(room_type_id)
);

-- Подчиненная таблица: Bookings (Бронирования)
CREATE TABLE bulkin_bookings (
    booking_id INT PRIMARY KEY IDENTITY(1, 1),
    room_id INT NOT NULL,
    guest_name VARCHAR(100) NOT NULL,
    guest_phone VARCHAR(20),
    guest_email VARCHAR(100),
    category_id INT NOT NULL,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    total_price DECIMAL(10,2) NOT NULL CHECK (total_price >= 0),
    booking_status VARCHAR(20) NOT NULL DEFAULT 'Подтверждено'
        CHECK (booking_status IN ('Подтверждено', 'Отменено')),
    created_date DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (room_id) REFERENCES bulkin_rooms(room_id),
    FOREIGN KEY (category_id) REFERENCES bulkin_guest_categories(category_id)
);