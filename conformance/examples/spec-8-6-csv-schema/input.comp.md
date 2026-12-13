---
md:
  data:
    - from: ./sales.csv
      as: sales
      schema:
        product: {from: "Product", type: string}
        unit_price: {from: "Unit price", type: number}
        units_sold: {from: "units-sold", type: number}
---
