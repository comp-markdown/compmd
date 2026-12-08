use super::*;
use std::rc::Rc;

fn function(
    name: &str,
    params: &[(&str, Type)],
    returns: Type,
    body: &str,
    calls: FunctionScope,
) -> Result<DocumentFunction, Error> {
    let params = params
        .iter()
        .map(|(name, ty)| ((*name).to_string(), ty.clone()))
        .collect();
    let program = Program::parse(body).expect("an expression");
    DocumentFunction::compile(name, params, returns, program, calls)
}

/// `twice(n: number): number`, `n * 2`.
fn twice() -> DocumentFunction {
    function(
        "twice",
        &[("n", Type::Double)],
        Type::Double,
        "n * 2.0",
        FunctionScope::default(),
    )
    .expect("checks")
}

#[test]
fn a_body_of_a_type_its_returns_doesnt_take_is_a_type_error_at_its_first_column() {
    let error = function(
        "label",
        &[("n", Type::Double)],
        Type::Double,
        "string(n)",
        FunctionScope::default(),
    )
    .expect_err("a string for a number");
    assert_eq!(error.at(), 0);
    assert!(
        error.message().contains("`label` returns"),
        "{}",
        error.message()
    );
}

#[test]
fn a_call_takes_as_many_arguments_as_it_has_params_each_of_its_type() {
    let twice = twice();
    assert_eq!(twice.name(), "twice");
    assert_eq!(
        twice.result_type(false, &[Type::Int], 4),
        Ok(Type::Double),
        "any number for a number"
    );
    let few = twice.result_type(false, &[], 4).expect_err("no argument");
    assert_eq!(
        (few.at(), few.message()),
        (4, "twice() takes (n: double), not 0 arguments")
    );
    let many = twice
        .result_type(true, &[Type::Double, Type::Double], 4)
        .expect_err("two arguments");
    assert_eq!(
        many.message(),
        "…twice() takes (n: double), not 2 arguments"
    );
    let wrong = twice
        .result_type(false, &[Type::String], 4)
        .expect_err("a string");
    assert_eq!(wrong.message(), "twice()'s `n` takes double, not string");
}

#[test]
fn a_call_gives_a_whole_number_as_a_number_and_calls_the_functions_of_its_document() {
    let mut calls = FunctionScope::default();
    calls.add_own(Rc::new(twice()));
    let quadruple = function(
        "quadruple",
        &[("n", Type::Double)],
        Type::Double,
        "twice(twice(n))",
        calls,
    )
    .expect("checks");
    let mut budget = 1_000;
    let result = quadruple.call(vec![Value::Int(3)], &mut budget, 0);
    assert!(
        matches!(result, Ok(Value::Double(n)) if (n - 12.0).abs() < f64::EPSILON),
        "{result:?}"
    );
    assert!(budget < 1_000, "the call spends the bound");
}

#[test]
fn a_calls_error_is_at_the_call_named_with_the_function_and_the_bound_is_the_expressions() {
    let whole = function(
        "whole",
        &[("s", Type::String)],
        Type::Int,
        "int(s)",
        FunctionScope::default(),
    )
    .expect("checks");
    let mut budget = 1_000;
    let error = whole
        .call(vec![Value::String("x".into())], &mut budget, 7)
        .expect_err("not an int");
    assert_eq!(
        (error.at(), error.message()),
        (7, "whole(): 'x' is not an int")
    );
    let mut spent = 0;
    let error = whole
        .call(vec![Value::String("4".into())], &mut spent, 7)
        .expect_err("no step left");
    assert_eq!(error, Error::Budget { at: 7 });
}
