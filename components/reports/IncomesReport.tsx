'use client'
import { money } from "@/lib/currency";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import apiClient from "@/config/apiClient";
import { ReportLoadingRows } from "@/components/reports/ReportTableState";
import { AppContext } from "@/context/AppContext";
import { IStock } from "@/types/IStock";
import { IUser } from "@/types/IUser";
import { useContext, useEffect, useRef, useState } from "react";
import { IDeposit } from "@/components/finance/incomes/deposits/types";
import { ILoanPayment } from "@/app/(app)/assembly/types";
import { ISocialFundsTransaction } from "@/types/ISocialFunds";
import { IOtherIncome } from "@/components/finance/incomes/others/types";
import { FileText, FileSpreadsheet } from "lucide-react";
import { Fragment } from "react";
import { ExpandButton, PaymentsByLoan, useLoanIndex } from "./LoanBreakdown";
  interface IDataState {
    stocks: IStock[]
    deposits: IDeposit[],
    users: IUser[]
    payments: ILoanPayment[],
    socialFunds: ISocialFundsTransaction[]
   others: IOtherIncome[]
  accumulated:{
    deposits:number;
    payments:number;
    interests:number;
    stocks:number;
    stocksValue:number;
    socialFundsSocial:number;
    socialFundsLegal:number;
    others:number;
}
  }

  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const formatCurrency = (amount: number) => money(amount);

  const generateMonthOptions = () => {
    const options = [];
    const startYear = 2024;
    const startMonth = 0; // January
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth();

    for (let year = startYear; year <= currentYear; year++) {
      const startM = year === startYear ? startMonth : 0;
      const endM = year === currentYear ? currentMonth : 11;
      for (let month = startM; month <= endM; month++) {
        options.push({ value: `${year}-${month}`, label: `${months[month]} ${year}` });
      }
    }
    return options;
  };

  const getBankIncomes = (data: IDataState) => {
    const bankIncomes = {
      stocks: data.stocks.filter(item => !item.userId).reduce((acc,i)=> acc+Number(i.quantity),0),
      stocksValue: data.stocks.filter(item => !item.userId).reduce((acc,i)=> acc + (Number(i.quantity) * i.price),0),
      deposits: data.deposits.filter(item => !item.userId).reduce((acc,i) => acc+i.amount,0),
      payments: data.payments.filter(item => !item.userId).reduce((acc,i) => acc+i.amount,0),
      interests: data.payments.filter(item => !item.userId).reduce((acc,i) => acc+Number(i.interest),0),
      socialFundsLegal: data.socialFunds.filter(item => !item.userId && item.socialFunds.name=='LEGAL').reduce((acc,i) => acc+i.amount,0),
      socialFundsSocial: data.socialFunds.filter(item => !item.userId && item.socialFunds.name=='SOCIAL').reduce((acc,i) => acc+i.amount,0),
      others: data.others.filter(item => !item.userId).reduce((acc,i) => acc+i.amount,0),
    };
    return bankIncomes;
  }

  //  const getSum = (data: IDataState) => {
  //   const sum = {
  //     stocks: data.stocks.reduce((acc,i)=> acc+Number(i.quantity),0),
  //     stocksValue: data.stocks.reduce((acc,i)=> acc + (Number(i.quantity) * i.price),0),
  //     deposits: data.deposits.reduce((acc,i) => acc+i.amount,0),
  //     payments: data.payments.reduce((acc,i) => acc+i.amount,0),
  //     interests: data.payments.reduce((acc,i) => acc+Number(i.interest),0),
  //     socialFundsLegal: data.socialFunds.reduce((acc,i) => acc+i.amount,0),
  //     socialFundsSocial: data.socialFunds.reduce((acc,i) => acc+i.amount,0),
  //     others: data.others.reduce((acc,i) => acc+i.amount,0),
  //   };
  //   return sum;
  // }
 const getTotalSum = (data: IDataState) => {
    const sum = {
      stocks: data.stocks.reduce((acc,i)=> acc+Number(i.quantity),0)+data.accumulated.stocks,
      stocksValue: data.stocks.reduce((acc,i)=> acc + (Number(i.quantity) * i.price),0) + data.accumulated.stocksValue,
      deposits: data.deposits.reduce((acc,i) => acc+i.amount,0) + data.accumulated.deposits,
      payments: data.payments.reduce((acc,i) => acc+i.amount,0) + data.accumulated.payments,
      interests: data.payments.reduce((acc,i) => acc+Number(i.interest),0) + data.accumulated.interests,
      socialFundsLegal: data.socialFunds.filter(item => item.socialFunds.name=='LEGAL').reduce((acc,i) => acc+i.amount,0) + data.accumulated.socialFundsLegal,
      socialFundsSocial: data.socialFunds.filter(item => item.socialFunds.name=='SOCIAL').reduce((acc,i) => acc+i.amount,0)+ data.accumulated.socialFundsSocial,
      others: data.others.reduce((acc,i) => acc+i.amount,0) + + data.accumulated.others,
    };
    return sum;
  }

function IncomesReportTable({ month }: { month?: string } = {}) {

  const [data,setData] = useState<IDataState>({
    stocks: [],
    users: [],
    deposits: [],
    payments: [],
    socialFunds: [],
    others: [],
    accumulated: {
    deposits:0,
    payments:0,
    interests:0,
    stocks:0,
    stocksValue:0,
    socialFundsSocial:0,
    socialFundsLegal:0,
    others:0,
    }
  })
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const defaultMonthValue = `${currentYear}-${currentMonth}`;
  const defaultMonthLabel = `${months[currentMonth]} ${currentYear}`;

  const [internalMonth, setSelectedMonth] = useState(defaultMonthValue);
  const selectedMonth = month ?? internalMonth;
  const monthLabel = (() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return `${months[m]} ${y}`;
  })();
  const requestId = useRef(0);
  const loanIndex = useLoanIndex();
  const monthEnd = (() => {
    const [y, mo] = selectedMonth.split('-').map(Number);
    return new Date(y, mo + 1, 0, 23, 59, 59, 999);
  })();
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const toggleRow = (id: string) => setOpenRows((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [, setSelectedMonthLabel] = useState(defaultMonthLabel);
  const [searchTerm, setSearchTerm] = useState('');
  const {bank} = useContext(AppContext)

  const fetchIncomes = async(monthValue: string) => {
    const id = ++requestId.current;
    const [year, month] = monthValue.split('-').map(Number);
    const startOfMonth = new Date(year, month, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
    const startOfDate = startOfMonth.toISOString();
    const endOfDate = endOfMonth.toISOString();
    setLoading(true);
    let res;
    try {
      res = await apiClient.get(`/reports/incomes?startOfDate=${startOfDate}&endOfDate=${endOfDate}`)
    } finally {
      if (id === requestId.current) setLoading(false);
    }
    if (id !== requestId.current) return;
    if (res.data) {
      console.log(res.data)
      setData(res.data);
    }
  };

  useEffect(() => {
    fetchIncomes(selectedMonth);
  }, [selectedMonth])

  const bankIncomes = getBankIncomes(data);
  // const sum = getSum(data);
  const totalSum = getTotalSum(data);
  const monthOptions = generateMonthOptions();

  const filteredUsers = data.users.filter(user => `${user.name} ${user.lastname}`.toLowerCase().includes(searchTerm.toLowerCase()));

  const filteredDeposits = data.deposits.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);
  const filteredPayments = data.payments.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);
  const filteredInterests = data.payments.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + Number(i.interest), 0);
  // const filteredStocks = data.stocks.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + Number(i.quantity), 0);
  const filteredStocksValue = data.stocks.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + (Number(i.quantity) * i.price), 0);
  const filteredSocialFundsLegal = data.socialFunds.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId) && item.socialFunds.name === 'LEGAL').reduce((acc, i) => acc + i.amount, 0);
  const filteredSocialFundsSocial = data.socialFunds.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId) && item.socialFunds.name === 'SOCIAL').reduce((acc, i) => acc + i.amount, 0);
  const filteredOthers = data.others.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);

  const handleMonthChange = (value: string) => {
    setSelectedMonth(value);
    const option = monthOptions.find(opt => opt.value === value);
    if (option) setSelectedMonthLabel(option.label);
  };

  const handleExportPDF = () => {
    // Placeholder for PDF export
    alert('Exportar a PDF');
  };

  const handleExportExcel = () => {
    // Placeholder for Excel export
    alert('Exportar a Excel');
  };

  return (
    <div className="space-y-6 py-5">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Reporte de Ingresos</CardTitle>
              {!month && <p className="text-muted-foreground">Selecciona un mes para ver los ingresos</p>}
            </div>
            <div className="flex items-center gap-4">
              {!month && (<Select value={selectedMonth} onValueChange={handleMonthChange}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Selecciona un mes" />
                </SelectTrigger>
                <SelectContent>
                  {monthOptions.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}
              <Input
                placeholder="Buscar por nombre..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-[200px]"
              />
              <Button onClick={handleExportPDF} variant="outline" className="[&_svg]:text-rose-600 dark:[&_svg]:text-rose-400">
                <FileText className="w-4 h-4 mr-2" />
                PDF
              </Button>
              <Button onClick={handleExportExcel} variant="outline" className="[&_svg]:text-emerald-600 dark:[&_svg]:text-emerald-400">
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Excel
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>
      <Card>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Fecha</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Nombres y Appellidos</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Deposito Ahorros</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Pagos de Capital</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Intereses Recibidos </TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Acciones</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Reserva Legal</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Fondo Social</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Otros</TableHead>
            <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Totales</TableHead>
          </TableRow>
        </TableHeader>
      <TableBody>
        {loading ? <ReportLoadingRows cols={11} /> : <>
        <TableRow>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{monthLabel}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{bank.bank.name}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankIncomes.deposits)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankIncomes.payments)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankIncomes.interests)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">
              <div>{bankIncomes.stocks}</div>
              <div className="text-sm text-muted-foreground">{formatCurrency(bankIncomes.stocksValue)}</div>
            </TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankIncomes.socialFundsLegal)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankIncomes.socialFundsSocial)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankIncomes.others)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap"></TableCell>
          </TableRow>
        {filteredUsers.map((user) => {
          const userDeposits = data.deposits.filter(item => item.userId ===user.id).reduce((acum, item) => acum + item.amount, 0);
          const capitalPayments = data.payments.filter(item => item.userId===user.id).reduce((acum,item)=> acum + item.amount, 0);
          const interestReceived = data.payments.filter(item => item.userId===user.id).reduce((acum,item)=> acum + Number(item.interest), 0);
          const acciones = data.stocks.filter(item => item.userId ===user.id).reduce((acum,item) => acum+Number(item.quantity),0);
          const accionesValue = data.stocks.filter(item => item.userId ===user.id).reduce((acum,item) => acum + (Number(item.quantity) * item.price),0);
          const legalAmount = data.socialFunds.filter(item => item.userId===user.id && item.socialFunds.name=='LEGAL').reduce((acum,item) => acum + Number(item.amount), 0);
          const socialAmount = data.socialFunds.filter(item => item.userId===user.id && item.socialFunds.name=='SOCIAL').reduce((acum,item) => acum + Number(item.amount), 0);
          const others = data.others.filter(item => item.userId === user.id).reduce((acum,item)=> acum+item.amount,0);
          const userLoanPayments = data.payments.filter((p) => {
            const loanId = (p as { loanId?: string | null }).loanId;
            return p.userId === user.id || (!p.userId && !!loanId && loanIndex[loanId]?.userId === user.id);
          });
          const isOpen = openRows.has(user.id);

          return (
          <Fragment key={user.id}>
          <TableRow>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{monthLabel}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">
              <div className="flex items-start">
                <ExpandButton open={isOpen} onClick={() => toggleRow(user.id)} disabled={userLoanPayments.length === 0} />
                <div>
                  <div>{user.lastname},</div>
                  <div>{user.name}</div>
                </div>
              </div>
            </TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userDeposits)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(capitalPayments)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(interestReceived)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">
              <div>{acciones}</div>
              <div className="text-sm text-muted-foreground">{formatCurrency(accionesValue)}</div>
            </TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(legalAmount)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(socialAmount)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(others)}</TableCell>
            <TableCell className="min-w-[100px] w-fit whitespace-nowrap"></TableCell>
          </TableRow>
          {isOpen && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={10} className="pt-0 pb-3 pl-12">
                <PaymentsByLoan
                  payments={userLoanPayments.map((p) => ({ ...p, loanId: (p as { loanId?: string | null }).loanId ?? null }))}
                  index={loanIndex}
                  asOf={monthEnd}
                />
              </TableCell>
            </TableRow>
          )}
          </Fragment>
        )
        })}
        
      </>}
      </TableBody>
      <TableFooter>
        <TableRow className="bg-gray-100 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <TableCell className="font-medium text-right min-w-[100px] w-fit whitespace-nowrap" colSpan={2}>
            Total Ingresos del Mes
          </TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredDeposits + bankIncomes.deposits)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredPayments + bankIncomes.payments)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredInterests + bankIncomes.interests)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredStocksValue + bankIncomes.stocksValue)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredSocialFundsLegal + bankIncomes.socialFundsLegal)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredSocialFundsSocial + bankIncomes.socialFundsSocial)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredOthers + bankIncomes.others)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredDeposits + bankIncomes.deposits + filteredPayments + bankIncomes.payments + filteredInterests + bankIncomes.interests + filteredStocksValue + bankIncomes.stocksValue + filteredSocialFundsLegal + bankIncomes.socialFundsLegal + filteredSocialFundsSocial + bankIncomes.socialFundsSocial + filteredOthers + bankIncomes.others)}</TableCell>
        </TableRow>
        <TableRow className="bg-gray-100 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <TableCell className="font-medium text-right min-w-[100px] w-fit whitespace-nowrap" colSpan={2}>
            Ingresos Acumulados del Mes Anterior
          </TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.deposits)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.payments)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.interests)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.stocksValue)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.socialFundsLegal)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.socialFundsSocial)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.others)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.deposits + data.accumulated.payments + data.accumulated.interests + data.accumulated.stocksValue + data.accumulated.socialFundsSocial + data.accumulated.socialFundsLegal + data.accumulated.others)}</TableCell>
        </TableRow>
        <TableRow className="bg-gray-100 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <TableCell className="font-medium text-right min-w-[100px] w-fit whitespace-nowrap" colSpan={2}>
            Total de Ingresos Acumulados a la Fecha
          </TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.deposits)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.payments)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.interests)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.stocksValue)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.socialFundsLegal)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.socialFundsSocial)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.others)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.deposits + totalSum.payments + totalSum.interests + totalSum.stocksValue + totalSum.socialFundsLegal + totalSum.socialFundsSocial + totalSum.others)}</TableCell>
        </TableRow>
         <TableRow className="border-t border-gray-200 dark:border-gray-700">
          <TableCell colSpan={11} className="py-2">
            <div className="text-center text-sm text-muted-foreground">
              ******************** Fin del Reporte de Ingresos ********************
            </div>
          </TableCell>
        </TableRow>
      </TableFooter>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export default IncomesReportTable;
