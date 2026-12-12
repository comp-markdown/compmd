//! A recursive-descent parser for CEL's grammar (cel-spec's `langdef.md`), one function per precedence level, with
//! the profile's macros.

use super::Error;
use super::ast::{CEL, Element, Entry, Expr, Literal, Macro, MacroVariables};
use super::lexer::{Token, tokens};
use super::ops::{BinaryOp, UnaryOp};
use crate::md::RemovedFunction;

/// How deeply an expression may nest. Deeper nesting is refused, so a hostile expression can't exhaust the stack of
/// the parser, the checker or the evaluator. Parentheses, each operator of a chain, signs and member accesses count
/// one each.
pub const MAX_DEPTH: usize = 64;

/// Parses `source` into a tree.
///
/// # Errors
///
/// A lexical or syntax error, at its column.
pub(crate) fn parse_expr(source: &str) -> Result<Expr, Error> {
    let mut parser = Parser {
        tokens: tokens(source)?,
        at: 0,
        depth: 0,
    };
    let expr = parser.expr()?;
    match parser.peek() {
        Token::End => Ok(expr),
        _ => Err(parser.unexpected()),
    }
}

struct Parser {
    tokens: Vec<(Token, usize)>,
    at: usize,
    depth: usize,
}

impl Parser {
    fn peek(&self) -> &Token {
        &self.tokens[self.at].0
    }

    fn position(&self) -> usize {
        self.tokens[self.at].1
    }

    fn next(&mut self) -> (Token, usize) {
        let token = self.tokens[self.at].clone();
        if self.at + 1 < self.tokens.len() {
            self.at += 1;
        }
        token
    }

    fn eat(&mut self, punct: &str) -> Option<usize> {
        match self.peek() {
            Token::Punct(p) if *p == punct => Some(self.next().1),
            _ => None,
        }
    }

    fn expect(&mut self, punct: &str) -> Result<usize, Error> {
        self.eat(punct).ok_or_else(|| {
            let found = match self.peek() {
                Token::End => "the expression ends".to_string(),
                other => format!("found {}", describe(other)),
            };
            Error::syntax(self.position(), format!("expected '{punct}' but {found}"))
        })
    }

    fn unexpected(&self) -> Error {
        unexpected(self.peek(), self.position())
    }

    /// One level deeper, refused past [`MAX_DEPTH`].
    fn deeper(&mut self) -> Result<(), Error> {
        self.depth += 1;
        if self.depth > MAX_DEPTH {
            return Err(Error::syntax(
                self.position(),
                "the expression is nested too deeply",
            ));
        }
        Ok(())
    }

    /// Parses with `parse`, then returns to the depth before it: a chain's operators count while it is parsed.
    fn level(
        &mut self,
        parse: impl FnOnce(&mut Self) -> Result<Expr, Error>,
    ) -> Result<Expr, Error> {
        let depth = self.depth;
        let expr = parse(self);
        self.depth = depth;
        expr
    }

    fn expr(&mut self) -> Result<Expr, Error> {
        self.level(|parser| {
            parser.deeper()?;
            let condition = parser.or()?;
            let Some(at) = parser.eat("?") else {
                return Ok(condition);
            };
            let then = parser.or()?;
            parser.expect(":")?;
            let otherwise = parser.expr()?;
            Ok(Expr::Conditional(
                Box::new(condition),
                Box::new(then),
                Box::new(otherwise),
                at,
            ))
        })
    }

    fn or(&mut self) -> Result<Expr, Error> {
        self.level(|parser| {
            let mut left = parser.and()?;
            while let Some(at) = parser.eat("||") {
                parser.deeper()?;
                left = Expr::Or(Box::new(left), Box::new(parser.and()?), at);
            }
            Ok(left)
        })
    }

    fn and(&mut self) -> Result<Expr, Error> {
        self.level(|parser| {
            let mut left = parser.relation()?;
            while let Some(at) = parser.eat("&&") {
                parser.deeper()?;
                left = Expr::And(Box::new(left), Box::new(parser.relation()?), at);
            }
            Ok(left)
        })
    }

    fn relation(&mut self) -> Result<Expr, Error> {
        use BinaryOp::{Equal, Greater, GreaterOrEqual, In, Less, LessOrEqual, NotEqual};
        self.chain(
            &[
                Less,
                LessOrEqual,
                Greater,
                GreaterOrEqual,
                Equal,
                NotEqual,
                In,
            ],
            Self::addition,
        )
    }

    fn addition(&mut self) -> Result<Expr, Error> {
        self.chain(&[BinaryOp::Add, BinaryOp::Subtract], Self::multiplication)
    }

    fn multiplication(&mut self) -> Result<Expr, Error> {
        use BinaryOp::{Divide, Multiply, Remainder};
        self.chain(&[Multiply, Divide, Remainder], |parser| parser.unary(true))
    }

    /// Operands joined by the operators of one precedence level, left-associative.
    fn chain(
        &mut self,
        operators: &[BinaryOp],
        operand: impl Fn(&mut Self) -> Result<Expr, Error>,
    ) -> Result<Expr, Error> {
        self.level(|parser| {
            let mut left = operand(parser)?;
            while let Some(op) = parser.binary_op().filter(|op| operators.contains(op)) {
                parser.deeper()?;
                let at = parser.next().1;
                left = Expr::Binary(op, Box::new(left), Box::new(operand(parser)?), at);
            }
            Ok(left)
        })
    }

    /// The binary operator at the current token, if it is one.
    fn binary_op(&self) -> Option<BinaryOp> {
        match self.peek() {
            Token::Punct(p) => BinaryOp::from_name(p),
            Token::Ident(word) if word == "in" => Some(BinaryOp::In),
            _ => None,
        }
    }

    /// A unary expression. A number right after a single `-` is one negative literal, so `-9223372036854775808`
    /// fits; after a second `-` it is unsigned again, as in CEL's grammar, so `--9223372036854775808` doesn't
    /// (`fold`).
    fn unary(&mut self, fold: bool) -> Result<Expr, Error> {
        self.level(|parser| {
            if let Some(at) = parser.eat("!") {
                parser.deeper()?;
                return Ok(unary(UnaryOp::Not, parser.unary(true)?, at));
            }
            let Some(at) = parser.eat("-") else {
                return parser.member();
            };
            parser.deeper()?;
            let fold = fold && parser.number_stands_alone();
            let literal = match parser.peek() {
                Token::Int(n) if fold => Literal::Int(-n),
                Token::MinIntMagnitude if fold => Literal::Int(i64::MIN),
                Token::Double(n) if fold => Literal::Double(-n),
                _ => return Ok(unary(UnaryOp::Negate, parser.unary(false)?, at)),
            };
            parser.next();
            Ok(Expr::Literal(literal, at))
        })
    }

    /// Whether the token after the current one isn't a member access, which binds tighter than a sign.
    fn number_stands_alone(&self) -> bool {
        !matches!(
            self.tokens.get(self.at + 1).map(|(token, _)| token),
            Some(Token::Punct("." | "["))
        )
    }

    fn member(&mut self) -> Result<Expr, Error> {
        let mut expr = self.primary()?;
        loop {
            if let Some(dot) = self.eat(".") {
                self.deeper()?;
                let optional = self.eat("?").is_some();
                let (Token::Ident(name), at) = self.next() else {
                    let what = if optional {
                        "a field"
                    } else {
                        "a field or method"
                    };
                    return Err(Error::syntax(
                        dot,
                        format!("expected {what} name after '.'"),
                    ));
                };
                expr = if optional {
                    Expr::OptSelect(Box::new(expr), name, at)
                } else if self.eat("(").is_some() {
                    let args = self.list_until(")")?;
                    macro_or_call(expr, name, args, at)?
                } else {
                    Expr::Select(Box::new(expr), name, at)
                };
            } else if let Some(at) = self.eat("[") {
                self.deeper()?;
                let optional = self.eat("?").is_some();
                let index = Box::new(self.expr()?);
                self.expect("]")?;
                expr = if optional {
                    Expr::OptIndex(Box::new(expr), index, at)
                } else {
                    Expr::Index(Box::new(expr), index, at)
                };
            } else {
                return Ok(expr);
            }
        }
    }

    fn primary(&mut self) -> Result<Expr, Error> {
        let (token, at) = self.next();
        Ok(match token {
            Token::Int(n) => Expr::Literal(Literal::Int(n), at),
            Token::Uint(n) => Expr::Literal(Literal::Uint(n), at),
            Token::Double(n) => Expr::Literal(Literal::Double(n), at),
            Token::String(s) => Expr::Literal(Literal::String(s), at),
            Token::MinIntMagnitude => return Err(Error::syntax(at, "int literal out of range")),
            Token::Ident(word) => match word.as_str() {
                "true" => Expr::Literal(Literal::Bool(true), at),
                "false" => Expr::Literal(Literal::Bool(false), at),
                "null" => Expr::Literal(Literal::Null, at),
                "in" => return Err(Error::syntax(at, "'in' isn't expected here")),
                _ if self.eat("(").is_some() => {
                    let args = self.list_until(")")?;
                    if word == "has" {
                        return has(args, at);
                    }
                    Expr::Call {
                        target: None,
                        name: word,
                        args,
                        at,
                    }
                }
                _ => Expr::Ident(word, at),
            },
            Token::Punct("(") => {
                let inner = self.expr()?;
                self.expect(")")?;
                inner
            }
            Token::Punct("[") => Expr::List(self.elements()?, at),
            Token::Punct("{") => Expr::Map(self.entries()?, at),
            other => return Err(unexpected(&other, at)),
        })
    }

    /// Comma-separated expressions up to `close`, which is consumed; a trailing comma is allowed.
    fn list_until(&mut self, close: &str) -> Result<Vec<Expr>, Error> {
        let mut items = Vec::new();
        while self.eat(close).is_none() {
            items.push(self.expr()?);
            if self.eat(",").is_none() {
                self.expect(close)?;
                break;
            }
        }
        Ok(items)
    }

    /// A list literal's elements up to `]`, which is consumed, each optional after `?`.
    fn elements(&mut self) -> Result<Vec<Element>, Error> {
        let mut elements = Vec::new();
        while self.eat("]").is_none() {
            let optional = self.eat("?").is_some();
            elements.push(Element {
                expr: self.expr()?,
                optional,
            });
            if self.eat(",").is_none() {
                self.expect("]")?;
                break;
            }
        }
        Ok(elements)
    }

    /// A map's entries up to `}`, which is consumed, each optional after `?`.
    fn entries(&mut self) -> Result<Vec<Entry>, Error> {
        let mut entries = Vec::new();
        while self.eat("}").is_none() {
            let optional = self.eat("?").is_some();
            let key = self.expr()?;
            self.expect(":")?;
            entries.push(Entry {
                key,
                value: self.expr()?,
                optional,
            });
            if self.eat(",").is_none() {
                self.expect("}")?;
                break;
            }
        }
        Ok(entries)
    }
}

fn unexpected(token: &Token, at: usize) -> Error {
    let message = match token {
        Token::End => "the expression ends too early".to_string(),
        other => format!("{} isn't expected here", describe(other)),
    };
    Error::syntax(at, message)
}

/// A token other than the end, for messages.
fn describe(token: &Token) -> String {
    match token {
        Token::Punct(p) => format!("'{p}'"),
        Token::Ident(word) => format!("'{word}'"),
        Token::String(_) => "a string".into(),
        _ => "a number".into(),
    }
}

fn unary(op: UnaryOp, operand: Expr, at: usize) -> Expr {
    Expr::Unary(op, Box::new(operand), at)
}

/// `has(operand.field)`.
fn has(mut args: Vec<Expr>, at: usize) -> Result<Expr, Error> {
    match (args.pop(), args.is_empty()) {
        (Some(Expr::Select(operand, field, field_at)), true) => {
            Ok(Expr::Has(operand, field, at, field_at))
        }
        _ => Err(Error::syntax(
            at,
            "has() takes one field selection, such as has(md.doc.title)",
        )),
    }
}

/// A method call; one of the comprehension macros when it is given variable names and the right number of arguments;
/// `cel.bind`; or `math.greatest` and `math.least` of two numbers or more, read as of the list of them, as cel-go's
/// macros read them.
fn macro_or_call(target: Expr, name: String, args: Vec<Expr>, at: usize) -> Result<Expr, Error> {
    let namespace = match &target {
        Expr::Ident(namespace, _) => Some(namespace.as_str()),
        _ => None,
    };
    match (namespace, name.as_str()) {
        (Some(CEL), "bind") => return bind(args, at),
        (Some("math"), "greatest" | "least") if args.len() > 1 => {
            let list_at = args[0].start();
            let elements = args
                .into_iter()
                .map(|expr| Element {
                    expr,
                    optional: false,
                })
                .collect();
            return Ok(call_expr(
                target,
                name,
                vec![Expr::List(elements, list_at)],
                at,
            ));
        }
        _ => {}
    }
    // `md.sortBy(xs, "f")` was an `md.` function, which the checker tells how to write now.
    let removed = namespace == Some("md") && RemovedFunction::from_name(&name).is_some();
    let Some(kind) = Macro::from_name(&name).filter(|_| !removed) else {
        return Ok(call_expr(target, name, args, at));
    };
    let two = match kind.variables() {
        MacroVariables::One => false,
        MacroVariables::Two => true,
        MacroVariables::OneOrTwo => args.len() == 3,
    };
    let filtered = kind.takes_filter(two) && args.len() == if two { 4 } else { 3 };
    let mut args = args.into_iter();
    let mut variable = || match args.next() {
        Some(Expr::Ident(name, _)) => Some(name),
        _ => None,
    };
    let var = variable();
    let second = if two { variable() } else { None };
    let filter = if filtered { args.next() } else { None };
    let (Some(var), Some(body), None) = (var, args.next(), args.next()) else {
        return Err(Error::syntax(at, macro_form(kind, two)));
    };
    if two && second.is_none() {
        return Err(Error::syntax(at, macro_form(kind, two)));
    }
    if second.as_ref() == Some(&var) {
        return Err(Error::syntax(
            at,
            format!("{name}() takes two different variable names, not '{var}' twice"),
        ));
    }
    Ok(Expr::Comprehension {
        kind,
        range: Box::new(target),
        var,
        second,
        filter: filter.map(Box::new),
        body: Box::new(body),
        at,
    })
}

fn call_expr(target: Expr, name: String, args: Vec<Expr>, at: usize) -> Expr {
    Expr::Call {
        target: Some(Box::new(target)),
        name,
        args,
        at,
    }
}

/// How a macro is written, for the error when it isn't: `map() takes a variable name, optionally a filter, and an
/// expression`.
fn macro_form(kind: Macro, two: bool) -> String {
    let name = kind.name();
    let variables = match kind.variables() {
        MacroVariables::One => "a variable name",
        MacroVariables::Two => "two variable names",
        MacroVariables::OneOrTwo => "one variable name or two",
    };
    let filter = if kind.takes_filter(two) || kind.takes_filter(!two) {
        ", optionally a filter,"
    } else {
        ""
    };
    let body = if kind == Macro::SortBy {
        "a key"
    } else {
        "an expression"
    };
    format!("{name}() takes {variables}{filter} and {body}")
}

/// `cel.bind(name, value, body)`.
fn bind(args: Vec<Expr>, at: usize) -> Result<Expr, Error> {
    let mut args = args.into_iter();
    match (args.next(), args.next(), args.next(), args.next()) {
        (Some(Expr::Ident(name, _)), Some(value), Some(body), None) => Ok(Expr::Bind {
            name,
            value: Box::new(value),
            body: Box::new(body),
            at,
        }),
        _ => Err(Error::syntax(
            at,
            "cel.bind() takes a variable name, its value and an expression",
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The tree as an S-expression, without positions.
    fn shape(source: &str) -> String {
        fn walk(expr: &Expr) -> String {
            let all = |args: &[Expr]| args.iter().map(walk).collect::<Vec<_>>().join(" ");
            match expr {
                Expr::Literal(Literal::Int(i), _) => i.to_string(),
                Expr::Literal(Literal::Double(d), _) => format!("{d:?}"),
                Expr::Literal(other, _) => format!("{other:?}"),
                Expr::Ident(name, _) => name.clone(),
                Expr::Select(operand, field, _) => format!("{}.{field}", walk(operand)),
                Expr::Index(operand, index, _) => format!("{}[{}]", walk(operand), walk(index)),
                Expr::OptSelect(operand, field, _) => format!("{}.?{field}", walk(operand)),
                Expr::OptIndex(operand, index, _) => format!("{}[?{}]", walk(operand), walk(index)),
                Expr::Unary(op, operand, _) => format!("({} {})", op.name(), walk(operand)),
                Expr::Binary(op, a, b, _) => format!("({} {} {})", op.name(), walk(a), walk(b)),
                Expr::Call {
                    target: Some(target),
                    name,
                    args,
                    ..
                } => format!("({}.{name} {})", walk(target), all(args)),
                Expr::Call {
                    target: None,
                    name,
                    args,
                    ..
                } => format!("({name} {})", all(args)),
                Expr::And(a, b, _) => format!("(&& {} {})", walk(a), walk(b)),
                Expr::Or(a, b, _) => format!("(|| {} {})", walk(a), walk(b)),
                Expr::Conditional(c, t, o, _) => format!("(? {} {} {})", walk(c), walk(t), walk(o)),
                Expr::List(items, _) => {
                    let items: Vec<String> = items
                        .iter()
                        .map(|item| {
                            format!(
                                "{}{}",
                                if item.optional { "?" } else { "" },
                                walk(&item.expr)
                            )
                        })
                        .collect();
                    format!("[{}]", items.join(" "))
                }
                Expr::Map(entries, _) => {
                    let entries: Vec<String> = entries
                        .iter()
                        .map(|entry| {
                            let optional = if entry.optional { "?" } else { "" };
                            format!("{optional}{}: {}", walk(&entry.key), walk(&entry.value))
                        })
                        .collect();
                    format!("{{{}}}", entries.join(", "))
                }
                Expr::Has(operand, field, ..) => format!("(has {}.{field})", walk(operand)),
                Expr::Comprehension {
                    kind,
                    range,
                    var,
                    second,
                    filter,
                    body,
                    ..
                } => {
                    let second = second
                        .as_ref()
                        .map(|second| format!(" {second}"))
                        .unwrap_or_default();
                    let filter = filter
                        .as_ref()
                        .map(|f| format!(" {}", walk(f)))
                        .unwrap_or_default();
                    format!(
                        "({} {} {var}{second}{filter} {})",
                        kind.name(),
                        walk(range),
                        walk(body)
                    )
                }
                Expr::Bind {
                    name, value, body, ..
                } => format!("(bind {name} {} {})", walk(value), walk(body)),
            }
        }
        parse_expr(source).map_or_else(
            |e| format!("error at {}: {}", e.at(), e.message()),
            |expr| walk(&expr),
        )
    }

    #[test]
    fn precedence_and_associativity_follow_cel() {
        assert_eq!(shape("1 - 2 - 3"), "(- (- 1 2) 3)");
        assert_eq!(
            shape("1 + 2 * 3 < 4 && a || b"),
            "(|| (&& (< (+ 1 (* 2 3)) 4) a) b)"
        );
        assert_eq!(
            shape("a <= b != c >= d == e > f % g / h"),
            "(> (== (>= (!= (<= a b) c) d) e) (/ (% f g) h))"
        );
        assert_eq!(shape("a ? b : c ? d : e"), "(? a b (? c d e))");
        assert_eq!(shape("-a.size()"), "(- (a.size ))");
        assert_eq!(shape("!a in b"), "(in (! a) b)");
        assert_eq!(shape("a.b[0].c"), "a.b[0].c");
        assert_eq!(shape("f(1, 2,)"), "(f 1 2)");
    }

    #[test]
    fn literals_lists_and_maps() {
        assert_eq!(
            shape("[1, 'a', true, null, 2.5, 3u]"),
            "[1 String(\"a\") Bool(true) Null 2.5 Uint(3)]"
        );
        assert_eq!(shape("{'a': 1, 2: [],}"), "{String(\"a\"): 1, 2: []}");
        assert_eq!(shape("{}"), "{}");
        assert_eq!(shape("[?a, b, ?c.d]"), "[?a b ?c.d]");
        assert_eq!(
            shape("{'t': a, ?'r': b}"),
            "{String(\"t\"): a, ?String(\"r\"): b}"
        );
        assert!(parse_expr("f(?a)").is_err(), "an argument isn't an entry");
    }

    #[test]
    fn signs_fold_into_number_literals() {
        assert_eq!(shape("-1"), "-1");
        assert_eq!(shape("-9223372036854775808"), "-9223372036854775808");
        assert_eq!(shape("-2.5"), "-2.5");
        assert_eq!(shape("--1"), "(- (- 1))");
        assert_eq!(shape("-1.size()"), "(- (1.size ))");
        assert_eq!(
            shape("--9223372036854775808"),
            "error at 2: int literal out of range"
        );
        assert_eq!(
            shape("9223372036854775808"),
            "error at 0: int literal out of range"
        );
        assert_eq!(
            shape("1 - -9223372036854775808"),
            "(- 1 -9223372036854775808)"
        );
        assert_eq!(shape("!!true"), "(! (! Bool(true)))");
    }

    #[test]
    fn macros_need_a_variable_name() {
        assert_eq!(shape("l.map(x, x * 2)"), "(map l x (* x 2))");
        assert_eq!(shape("l.map(x, x > 0, x)"), "(map l x (> x 0) x)");
        assert_eq!(shape("l.exists_one(x, x)"), "(exists_one l x x)");
        assert_eq!(shape("l.all(x, x)"), "(all l x x)");
        assert_eq!(shape("l.exists(x, x)"), "(exists l x x)");
        assert_eq!(shape("l.filter(x, x)"), "(filter l x x)");
        assert_eq!(
            shape("l.all(1, true)"),
            "error at 2: all() takes one variable name or two and an expression"
        );
        assert_eq!(
            shape("l.filter(1, true)"),
            "error at 2: filter() takes a variable name and an expression"
        );
        assert_eq!(
            shape("l.map(x)"),
            "error at 2: map() takes a variable name, optionally a filter, and an expression"
        );
        assert_eq!(shape("o.optMap(x, x + 1)"), "(optMap o x (+ x 1))");
        assert_eq!(shape("o.optFlatMap(x, x)"), "(optFlatMap o x x)");
        assert_eq!(shape("has(a.b)"), "(has a.b)");
        assert_eq!(
            shape("has(a)"),
            "error at 0: has() takes one field selection, such as has(md.doc.title)"
        );
    }

    #[test]
    fn the_extensions_macros_take_their_variables() {
        assert_eq!(shape("l.sortBy(x, -x)"), "(sortBy l x (- x))");
        assert_eq!(shape("l.all(i, v, i < v)"), "(all l i v (< i v))");
        assert_eq!(shape("m.exists_one(k, v, v)"), "(exists_one m k v v)");
        assert_eq!(shape("l.transformList(i, v, v)"), "(transformList l i v v)");
        assert_eq!(
            shape("l.transformMap(i, v, i > 0, v)"),
            "(transformMap l i v (> i 0) v)"
        );
        assert_eq!(
            shape("l.transformList(i, v)"),
            "error at 2: transformList() takes two variable names, optionally a filter, and an expression"
        );
        assert_eq!(
            shape("l.transformMapEntry(i, 1, v)"),
            "error at 2: transformMapEntry() takes two variable names, optionally a filter, and an expression"
        );
        assert_eq!(
            shape("l.all(v, v, true)"),
            "error at 2: all() takes two different variable names, not 'v' twice"
        );
        assert_eq!(
            shape("l.sortBy(1, x)"),
            "error at 2: sortBy() takes a variable name and a key"
        );
        assert_eq!(shape("cel.bind(x, 1, x + x)"), "(bind x 1 (+ x x))");
        assert_eq!(
            shape("cel.bind(1, 1, 1)"),
            "error at 4: cel.bind() takes a variable name, its value and an expression"
        );
        assert_eq!(shape("math.greatest(1, a, 3)"), "(math.greatest [1 a 3])");
        assert_eq!(shape("math.least(l)"), "(math.least l)");
        assert_eq!(shape("other.greatest(1, 2)"), "(other.greatest 1 2)");
        assert_eq!(shape("md.sortBy(l, \"f\")"), "(md.sortBy l String(\"f\"))");
    }

    #[test]
    fn optional_selections_and_indexes() {
        assert_eq!(shape("a.?b.c"), "a.?b.c");
        assert_eq!(shape("l[?0]"), "l[?0]");
        assert_eq!(shape("m[?'k'].?v"), "m[?String(\"k\")].?v");
        assert_eq!(shape("a ? b : c"), "(? a b c)", "a conditional still");
        assert_eq!(shape("a.?1"), "error at 1: expected a field name after '.'");
        assert!(matches!(
            parse_expr("a.?b"),
            Ok(Expr::OptSelect(_, field, 3)) if field == "b"
        ));
    }

    #[test]
    fn nodes_are_at_their_operator_or_name() {
        let expr = parse_expr("a.b * c[1]");
        assert!(matches!(
            &expr,
            Ok(Expr::Binary(BinaryOp::Multiply, a, b, 4))
                if matches!(&**a, Expr::Select(_, field, 2) if field == "b")
                    && matches!(&**b, Expr::Index(_, _, 7))
        ));
    }

    #[test]
    fn deep_nesting_is_refused() {
        let nested = |n: usize| format!("{}1{}", "(".repeat(n), ")".repeat(n));
        assert!(parse_expr(&nested(MAX_DEPTH - 1)).is_ok());
        assert!(parse_expr(&nested(200)).is_err());
        assert!(parse_expr(&vec!["1"; 200].join(" + ")).is_err());
        assert!(parse_expr(&vec!["1"; 60].join(" + ")).is_ok());
        assert!(parse_expr(&format!("{}true", "!".repeat(200))).is_err());
        assert!(parse_expr(&format!("{}1", "-".repeat(200))).is_err());
        assert!(parse_expr(&format!("a{}", ".b".repeat(200))).is_err());
        assert!(parse_expr(&format!("a{}", "[0]".repeat(200))).is_err());
        for chain in ["||", "&&", "==", "*"] {
            let source = vec!["a"; 200].join(chain);
            assert_eq!(
                parse_expr(&source).map_err(|e| e.message().to_string()),
                Err("the expression is nested too deeply".into()),
                "{chain}"
            );
        }
    }

    #[test]
    fn syntax_errors_say_what_was_found() {
        assert_eq!(shape("1 +"), "error at 3: the expression ends too early");
        assert_eq!(
            shape("(1"),
            "error at 2: expected ')' but the expression ends"
        );
        assert_eq!(shape("1 2"), "error at 2: a number isn't expected here");
        assert_eq!(shape(")"), "error at 0: ')' isn't expected here");
        assert_eq!(
            shape("a.'x'"),
            "error at 1: expected a field or method name after '.'"
        );
        assert_eq!(shape("a.1"), "error at 1: a number isn't expected here");
        assert_eq!(shape("in"), "error at 0: 'in' isn't expected here");
        assert_eq!(
            shape("{'a' 1}"),
            "error at 5: expected ':' but found a number"
        );
        assert_eq!(
            shape("[1 2]"),
            "error at 3: expected ']' but found a number"
        );
        assert_eq!(
            shape("{'a': 1 'b'}"),
            "error at 8: expected '}' but found a string"
        );
        assert_eq!(shape("a b"), "error at 2: 'b' isn't expected here");
        assert_eq!(shape("'"), "error at 0: unterminated string");
    }
}
