
export interface Author {
  author_id: number;
  first_name: string;
  last_name: string;
  biography: string;
}

export interface Genre {
  genre_id: number;
  name: string;
  description: string;
}

export interface Book {
  book_id: number;
  title: string;
  author_id: number;
  genre_id: number;
  price: number;
  stock_qty: number;
}

export interface Customer {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  registration_date: Date;
}

export interface Order {
  order_id: number;
  customer_id: number;
  order_date: Date;
  total_amount: number;
  status: string;
}

export interface OrderItem {
  order_item_id: number;
  order_id: number;
  book_id: number;
  quantity: number;
  unit_price: number;
}

export interface AuthorPair {
  a1: number;
  a2: number;
}

export interface CustPair {
  c1: number;
  c2: number;
}
