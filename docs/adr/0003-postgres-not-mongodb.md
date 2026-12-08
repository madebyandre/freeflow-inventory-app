# Postgres, not MongoDB

We store data in Postgres (hosted on Neon, accessed through Drizzle) rather than MongoDB, which was the first instinct for a full-stack JavaScript app. Almost every number Freeflow shows (On-hand Quantity, Stock Value, Margin, Dead Stock) is a sum or group over Stock Movements, which is plain SQL. Refusing a Movement that would take stock below zero needs a transaction with a row lock when two Users record Outs at once. And Businesses, Users, Products and Movements all reference each other. Each of these is simpler and safer in a relational database.
