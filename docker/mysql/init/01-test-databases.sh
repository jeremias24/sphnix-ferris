#!/bin/sh
# Runs once, when the MySQL volume is first created. `cargo test` builds numbered copies of
# the database (sphnix_1, sphnix_2, ...), so the app user may create databases with that prefix.
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "GRANT ALL PRIVILEGES ON \`${MYSQL_DATABASE}\\_%\`.* TO '${MYSQL_USER}'@'%'; FLUSH PRIVILEGES;"
