-- Por padrão o dbt criaria "staging_marts". Aqui o schema usa o nome pedido.
{% macro generate_schema_name(custom_schema_name, node) -%}
    {{ custom_schema_name or target.schema }}
{%- endmacro %}
