# Anonymized bank statement fixtures

These files are **fake** sample statements used only for automated accuracy scoring.

## Layout

```
fixtures/<bank>/
  statement.txt   # anonymized statement text
  expected.json   # golden parsed transactions
```

## Rules

- Never put a real bank PDF or real account number here.
- Mask account numbers as `XXXXXX1234`.
- Use fake names like `Demo User`.
- After changing a parser, run:

```bash
python -m accuracy
python -m unittest discover -s tests -v
```

## Supported banks

HDFC, ICICI, SBI, Indian Bank, Axis, Kotak
