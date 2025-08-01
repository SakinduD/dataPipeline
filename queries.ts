import neo4j from "neo4j-driver";

const neo4jDriver = neo4j.driver(
  "bolt://localhost:7687",
  neo4j.auth.basic("neo4j", "neo4j123")
);

async function findShortestAuthorPath(author1: number, author2: number) {
  const session = neo4jDriver.session({ database: "bookstore" });
  const cypher = `
    MATCH p = shortestPath(
      (a1:Author {author_id: $author1})-[:WRITTEN_BY|HAS_GENRE|SIMILAR_GENRE|CONTAINS|BOUGHT_SAME_BOOK|PLACED_ORDER*1..10]-(a2:Author {author_id: $author2})
    )
    RETURN [node IN nodes(p) | node.first_name + ' ' + node.last_name] AS path_names, length(p) AS hops;
  `;
  const result = await session.run(cypher, { author1, author2 });
  if (result.records.length > 0) {
    console.log('Shortest author path:', result.records[0].get('path_names'), 'Hops:', result.records[0].get('hops'));
  } else {
    console.log('No path found between these authors.');
  }
  await session.close();
}

async function findShortestCustomerPath(cust1: number, cust2: number) {
  const session = neo4jDriver.session({ database: "bookstore" });
  const cypher = `
    MATCH p = shortestPath(
      (c1:Customer {customer_id: $cust1})-[:PLACED_ORDER|CONTAINS|BOUGHT_SAME_BOOK*]-(c2:Customer {customer_id: $cust2})
    )
    RETURN [node IN nodes(p) | node.first_name + ' ' + node.last_name] AS path_names, length(p) AS hops;
  `;
  const result = await session.run(cypher, { cust1, cust2 });
  if (result.records.length > 0) {
    console.log('Shortest customer path:', result.records[0].get('path_names'), 'Hops:', result.records[0].get('hops'));
  } else {
    console.log('No path found between these customers.');
  }
  await session.close();
}

async function main() {
  await findShortestAuthorPath(8, 9);
  await findShortestCustomerPath(8, 10);
  await neo4jDriver.close();
}

main().catch(console.error);
