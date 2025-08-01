import mysql from "mysql2/promise";
import neo4j, { Driver } from "neo4j-driver";
import type { RowDataPacket } from "mysql2";
import { Author, Genre, Book, Customer, Order, OrderItem, AuthorPair, CustPair } from "./types";

const mysqlConfig = {
  host: "localhost",
  user: "root",
  password: "root123",
  database: "BookStore",
};

const neo4jDriver: Driver = neo4j.driver(
  "bolt://localhost:7687",
  neo4j.auth.basic("neo4j", "neo4j123")
);

async function runPipeline(): Promise<void> {
  const mysqlConn = await mysql.createConnection(mysqlConfig);
  const session = neo4jDriver.session({ database: "bookstore" });

  await session.run("MATCH (n) DETACH DELETE n");

  // Insert Authors
  const [rows] = await mysqlConn.query<RowDataPacket[]>(
    "SELECT * FROM Authors"
  );
  const authors: Author[] = rows as Author[];
  for (const author of authors) {
    await session.run(
      "CREATE (:Author {author_id: $author_id, first_name: $first_name, last_name: $last_name})",
      {
        author_id: author.author_id,
        first_name: author.first_name,
        last_name: author.last_name,
      }
    );
  }

  // Insert Genres
  const [genreRows] = await mysqlConn.query<RowDataPacket[]>(
    "SELECT * FROM Genres"
  );
  const genres: Genre[] = genreRows as Genre[];
  for (const genre of genres) {
    await session.run("CREATE (:Genre {genre_id: $genre_id, name: $name})", {
      genre_id: genre.genre_id,
      name: genre.name,
    });
  }

  // Insert Books & relationships
  const [bookRows] = await mysqlConn.query<RowDataPacket[]>(
    "SELECT * FROM Books"
  );
  const books: Book[] = bookRows as Book[];
  for (const book of books) {
    await session.run(
      "CREATE (:Book {book_id: $book_id, title: $title, price: $price})",
      {
        book_id: book.book_id,
        title: book.title,
        price: book.price,
      }
    );
    await session.run(
      `
      MATCH (b:Book {book_id: $book_id}), (a:Author {author_id: $author_id})
      CREATE (b)-[:WRITTEN_BY]->(a)
      `,
      {
        book_id: book.book_id,
        author_id: book.author_id,
      }
    );
    await session.run(
      `
      MATCH (b:Book {book_id: $book_id}), (g:Genre {genre_id: $genre_id})
      CREATE (b)-[:HAS_GENRE]->(g)
      `,
      {
        book_id: book.book_id,
        genre_id: book.genre_id,
      }
    );
  }

  // Insert Customers
  const [customerRows] = await mysqlConn.query<RowDataPacket[]>(
    "SELECT * FROM Customers"
  );
  const customers: Customer[] = customerRows as Customer[];
  for (const customer of customers) {
    await session.run(
      "CREATE (:Customer {customer_id: $customer_id, first_name: $first_name, last_name: $last_name})",
      {
        customer_id: customer.customer_id,
        first_name: customer.first_name,
        last_name: customer.last_name,
      }
    );
  }

  // Insert Orders & relationships
  const [orderRows] = await mysqlConn.query<RowDataPacket[]>(
    "SELECT * FROM Orders"
  );
  const orders: Order[] = orderRows as Order[];
  for (const order of orders) {
    await session.run(
      "CREATE (:Order {order_id: $order_id, total_amount: $total_amount, status: $status})",
      {
        order_id: order.order_id,
        total_amount: order.total_amount,
        status: order.status,
      }
    );
    await session.run(
      `
      MATCH (c:Customer {customer_id: $customer_id}), (o:Order {order_id: $order_id})
      CREATE (c)-[:PLACED_ORDER]->(o)
      `,
      {
        customer_id: order.customer_id,
        order_id: order.order_id,
      }
    );
  }

  // Insert OrderItems & relationships
  const [orderItemRows] = await mysqlConn.query<RowDataPacket[]>(
    "SELECT * FROM Order_Items"
  );
  const orderItems: OrderItem[] = orderItemRows as OrderItem[];
  for (const item of orderItems) {
    await session.run(
      `
      MATCH (o:Order {order_id: $order_id}), (b:Book {book_id: $book_id})
      CREATE (o)-[:CONTAINS {quantity: $quantity, unit_price: $unit_price}]->(b)
      `,
      {
        order_id: item.order_id,
        book_id: item.book_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }
    );
  }
// creating simmilar genre relationships
  const [authorPairsRows] = await mysqlConn.query<RowDataPacket[]>(
    `SELECT DISTINCT
       b1.author_id AS a1,
       b2.author_id AS a2
     FROM Books b1
     JOIN Books b2
       ON b1.genre_id = b2.genre_id
       AND b1.author_id < b2.author_id;`
  );
  const authorPairs = authorPairsRows as AuthorPair[];
  for (const { a1, a2 } of authorPairs) {
    await session.run(
      `
      MATCH (x:Author {author_id: $a1}), (y:Author {author_id: $a2})
      MERGE (x)-[:SIMILAR_GENRE]-(y)
      `,
      { a1, a2 }
    );
  }

  // creating bought same book relationships
  const [custPairsRows] = await mysqlConn.query<RowDataPacket[]>(
    `SELECT DISTINCT
       o1.customer_id AS c1,
       o2.customer_id AS c2
     FROM Orders o1
     JOIN Order_Items oi1 ON o1.order_id = oi1.order_id
     JOIN Order_Items oi2 ON oi1.book_id = oi2.book_id
     JOIN Orders o2       ON oi2.order_id = o2.order_id
     WHERE o1.customer_id < o2.customer_id;`
  );
  const custPairs = custPairsRows as CustPair[];
  for (const { c1, c2 } of custPairs) {
    await session.run(
      `
      MATCH (c1:Customer {customer_id: $c1}), (c2:Customer {customer_id: $c2})
      MERGE (c1)-[:BOUGHT_SAME_BOOK]-(c2)
      `,
      { c1, c2 }
    );
  }
  await session.close();
  await mysqlConn.end();
  await neo4jDriver.close();
  console.log("Pipeline completed!");
}

runPipeline().catch((err) => {
  console.error("Pipeline failed:", err);
});
